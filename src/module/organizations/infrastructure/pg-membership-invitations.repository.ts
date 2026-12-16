import { Inject, Injectable } from '@nestjs/common';
import { MEMBERSHIP_INVITATIONS, type IMembershipInvitationsPort, type MembershipInvitationDelivery, type MembershipInvitationStatus } from '../application/ports/membership-invitations.port';
import { REGISTRATION_IDENTITY, type IRegistrationIdentityPort } from '../application/ports/registration-identity.port';
import { ROSTER_ACCESS, type IRosterAccessPort } from '../application/ports/roster-access.port';
import { REGISTRATION_CLOCK, type IClockPort } from '../application/ports/registration-clock.port';
import { MembershipInvitationError } from '../domain/exceptions/membership-invitation.error';
import { PgTransaction } from './pg-transaction';

@Injectable()
export class PgMembershipInvitationsRepository implements IMembershipInvitationsPort {
  constructor(
    @Inject(ROSTER_ACCESS) private readonly roster: IRosterAccessPort,
    @Inject(REGISTRATION_IDENTITY) private readonly identity: IRegistrationIdentityPort,
    @Inject(REGISTRATION_CLOCK) private readonly clock: IClockPort,
  ) {}

  reserve(delivery: MembershipInvitationDelivery): Promise<void> {
    return this.roster.transaction(async transaction => {
      const client = PgTransaction.clientFor(transaction);
      await this.lockAccount(transaction, delivery.inviterAccountId);
      await this.lockOrganization(client, delivery.organizationId);
      await this.requireAdministrator(transaction, delivery.organizationId, delivery.inviterAccountId);
      await this.lockEmail(client, delivery.organizationId, delivery.email);
      const pending = await client.query(
        `SELECT 1 FROM organization_membership_invitations
         WHERE organization_id = $1 AND email = $2 AND state = 'pending'`,
        [delivery.organizationId, delivery.email],
      );
      if (pending.rowCount) throw new MembershipInvitationError('conflict');
      const activeMembership = await client.query(
        `SELECT 1 FROM identity_accounts AS accounts
         JOIN organization_memberships AS memberships ON memberships.account_id = accounts.id
         WHERE lower(accounts.email) = $2 AND memberships.organization_id = $1 AND memberships.ended_at IS NULL`,
        [delivery.organizationId, delivery.email],
      );
      if (activeMembership.rowCount) throw new MembershipInvitationError('conflict');
      await client.query(
        `INSERT INTO organization_membership_invitations
         (id, organization_id, email, inviter_account_id, grants_read, grants_maintenance,
          token_hash, state, idempotency_key, delivery_ciphertext, delivery_key_version,
          delivery_started_at, delivery_lease_until, delivery_attempts, created_at, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8, $9, $10, $11, $11::timestamptz + interval '60 seconds', 0, $11, $12)`,
        [delivery.id, delivery.organizationId, delivery.email, delivery.inviterAccountId,
          delivery.grantsRead, delivery.grantsMaintenance, delivery.tokenHash,
          delivery.idempotencyKey, delivery.encryptedMessage, delivery.keyVersion,
          new Date(delivery.occurredAt), new Date(delivery.expiresAt)],
      );
    });
  }

  async activate(invitationId: string, occurredAt: number): Promise<boolean> {
    return this.roster.transaction(async transaction => {
      const client = PgTransaction.clientFor(transaction);
      const candidate = await client.query<{
        organization_id: string; email: string; inviter_account_id: string;
      }>(
        'SELECT organization_id, email, inviter_account_id FROM organization_membership_invitations WHERE id = $1',
        [invitationId],
      );
      const initial = candidate.rows[0];
      if (!initial) return false;
      await this.lockAccount(transaction, initial.inviter_account_id);
      await this.lockOrganization(client, initial.organization_id);
      const administrator = await this.isAdministrator(transaction, initial.organization_id, initial.inviter_account_id);
      await this.lockEmail(client, initial.organization_id, initial.email);
      const rows = await client.query<{ id: string; state: string; inviter_account_id: string }>(
        `SELECT id, state, inviter_account_id FROM organization_membership_invitations
         WHERE organization_id = $1 AND email = $2 AND state IN ('active', 'pending')
         ORDER BY id FOR UPDATE`, [initial.organization_id, initial.email],
      );
      const pending = rows.rows.find(row => row.id === invitationId && row.state === 'pending');
      if (!pending || !administrator) {
        if (pending) await this.terminalize(client, invitationId, 'failed', occurredAt);
        return false;
      }
      for (const active of rows.rows.filter(row => row.state === 'active')) {
        await this.terminalize(client, active.id, 'superseded', occurredAt);
        await this.audit(client, initial.organization_id, active.id, initial.inviter_account_id, null, 'invitation_superseded', occurredAt);
      }
      await client.query(
        `UPDATE organization_membership_invitations
         SET state = 'active', idempotency_key = NULL, delivery_ciphertext = NULL,
             delivery_key_version = NULL, delivery_started_at = NULL, delivery_lease_until = NULL
         WHERE id = $1`, [invitationId],
      );
      await this.audit(client, initial.organization_id, invitationId, initial.inviter_account_id, null, 'invitation_issued', occurredAt);
      return true;
    });
  }

  async fail(invitationId: string, occurredAt: number): Promise<void> {
    await this.roster.transaction(async transaction => {
      const client = PgTransaction.clientFor(transaction);
      await this.terminalize(client, invitationId, 'failed', occurredAt);
    });
  }

  async release(invitationId: string): Promise<void> {
    await this.roster.transaction(async transaction => {
      await PgTransaction.clientFor(transaction).query(
        `UPDATE organization_membership_invitations SET delivery_lease_until = NULL
         WHERE id = $1 AND state = 'pending'`, [invitationId],
      );
    });
  }

  async claimPending(occurredAt: number) {
    return this.roster.transaction(async transaction => {
      const client = PgTransaction.clientFor(transaction);
      const expired = await client.query<{ id: string }>(
        `SELECT id FROM organization_membership_invitations
         WHERE state = 'pending' AND delivery_started_at <= $1::timestamptz - interval '24 hours'
         ORDER BY delivery_started_at, id FOR UPDATE SKIP LOCKED LIMIT 20`, [new Date(occurredAt)],
      );
      for (const row of expired.rows) await this.terminalize(client, row.id, 'failed', occurredAt);
      // Reserve time for both provider attempts before its idempotency window closes.
      const claimed = await client.query<{
        id: string; email: string; idempotency_key: string; delivery_ciphertext: Buffer; delivery_key_version: number;
      }>(
        `WITH candidates AS (
           SELECT id FROM organization_membership_invitations
           WHERE state = 'pending' AND (delivery_lease_until IS NULL OR delivery_lease_until <= $1)
             AND delivery_started_at > $1::timestamptz - interval '24 hours' + interval '30 seconds'
           ORDER BY created_at, id FOR UPDATE SKIP LOCKED LIMIT 1
         )
         UPDATE organization_membership_invitations AS invitations
         SET delivery_lease_until = $1::timestamptz + interval '60 seconds', delivery_attempts = delivery_attempts + 1
         FROM candidates WHERE invitations.id = candidates.id
         RETURNING invitations.id, invitations.email, invitations.idempotency_key,
                   invitations.delivery_ciphertext, invitations.delivery_key_version`,
        [new Date(occurredAt)],
      );
      return claimed.rows.map(row => ({
        id: row.id, email: row.email, idempotencyKey: row.idempotency_key,
        encryptedMessage: row.delivery_ciphertext, keyVersion: row.delivery_key_version,
      }));
    });
  }

  async cleanRetention(occurredAt: number): Promise<void> {
    await this.roster.transaction(async transaction => {
      const client = PgTransaction.clientFor(transaction);
      await client.query(
        `WITH expired AS (
           SELECT id FROM organization_membership_invitations
           WHERE state = 'active' AND expires_at <= $1
           ORDER BY expires_at, id FOR UPDATE SKIP LOCKED LIMIT 100
         )
         UPDATE organization_membership_invitations AS invitations
         SET state = 'expired', terminal_at = invitations.expires_at,
             retention_until = invitations.expires_at + interval '7 days'
         FROM expired WHERE invitations.id = expired.id`, [new Date(occurredAt)],
      );
      await client.query(
        `WITH expired AS (
           SELECT id FROM organization_membership_invitations WHERE retention_until <= $1
           ORDER BY retention_until, id FOR UPDATE SKIP LOCKED LIMIT 100
         )
         DELETE FROM organization_membership_invitations AS invitations
         USING expired WHERE invitations.id = expired.id`, [new Date(occurredAt)],
      );
    });
  }

  async findActiveByToken(tokenHash: Buffer, occurredAt: number): Promise<{ email: string } | null> {
    const result = await this.roster.transaction(transaction => PgTransaction.clientFor(transaction).query<{ email: string }>(
      `SELECT email FROM organization_membership_invitations
       WHERE token_hash = $1 AND state = 'active' AND expires_at > $2`,
      [tokenHash, new Date(occurredAt)],
    ));
    return result.rows[0] ?? null;
  }

  async status(organizationId: string, invitationId: string, actorAccountId: string): Promise<MembershipInvitationStatus | null> {
    return this.roster.transaction(async transaction => {
      const client = PgTransaction.clientFor(transaction);
      if (!await this.identity.lockAccountAndCheckIfActive(transaction, actorAccountId)) return null;
      if (!await this.lockOrganization(client, organizationId)) return null;
      if (!await this.isAdministrator(transaction, organizationId, actorAccountId)) return null;
      const result = await client.query<{ state: MembershipInvitationStatus['status']; expires_at: Date }>(
        `SELECT CASE WHEN state = 'active' AND expires_at <= now() THEN 'expired' ELSE state END AS state, expires_at
         FROM organization_membership_invitations
         WHERE organization_id = $1 AND id = $2
           AND coalesce(retention_until, expires_at + interval '7 days') > now()`,
        [organizationId, invitationId],
      );
      const row = result.rows[0];
      return row ? { invitationId, status: row.state, expiresAt: row.expires_at.getTime() } : null;
    });
  }

  async cancel(organizationId: string, invitationId: string, actorAccountId: string, occurredAt: number): Promise<boolean> {
    return this.roster.transaction(async transaction => {
      const client = PgTransaction.clientFor(transaction);
      await this.lockAccount(transaction, actorAccountId);
      if (!await this.lockOrganization(client, organizationId)) throw new MembershipInvitationError('notFound');
      await this.requireAdministrator(transaction, organizationId, actorAccountId);
      const invitation = await client.query<{ state: string; email: string; expires_at: Date }>(
        `SELECT state, email, expires_at FROM organization_membership_invitations
         WHERE organization_id = $1 AND id = $2`, [organizationId, invitationId],
      );
      const row = invitation.rows[0];
      if (!row) throw new MembershipInvitationError('notFound');
      if (row.state === 'active' && row.expires_at.getTime() <= occurredAt) throw new MembershipInvitationError('conflict');
      await this.lockEmail(client, organizationId, row.email);
      const currentInvitation = await client.query<{ state: string }>(
        'SELECT state FROM organization_membership_invitations WHERE organization_id = $1 AND id = $2 FOR UPDATE',
        [organizationId, invitationId],
      );
      const currentState = currentInvitation.rows[0]?.state;
      if (!['active', 'pending'].includes(currentState ?? '')) throw new MembershipInvitationError('conflict');
      const candidates = await client.query<{ id: string; state: string }>(
        `SELECT id, state FROM organization_membership_invitations
         WHERE organization_id = $1 AND email = $2 AND state IN ('active', 'pending') ORDER BY id FOR UPDATE`,
        [organizationId, row.email],
      );
      for (const candidate of candidates.rows) {
        if (candidate.id === invitationId || (currentState === 'active' && candidate.state === 'pending')) {
          await this.terminalize(client, candidate.id, 'cancelled', occurredAt);
          await this.audit(client, organizationId, candidate.id, actorAccountId, null, 'invitation_cancelled', occurredAt);
        }
      }
      return true;
    });
  }

  async accept(tokenHash: Buffer, accountId: string, membershipId: string): Promise<boolean> {
    const locator = await this.roster.transaction(transaction => PgTransaction.clientFor(transaction).query<{
      organization_id: string; inviter_account_id: string; email: string;
    }>(
      'SELECT organization_id, inviter_account_id, email FROM organization_membership_invitations WHERE token_hash = $1', [tokenHash],
    ));
    const initial = locator.rows[0];
    if (!initial) throw new MembershipInvitationError('notFound');
    return this.roster.transaction(async transaction => {
      const client = PgTransaction.clientFor(transaction);
      let inviterActive = false;
      for (const id of [...new Set([accountId, initial.inviter_account_id])].sort()) {
        const active = await this.identity.lockAccountAndCheckIfActive(transaction, id);
        if (id === accountId && !active) throw new MembershipInvitationError('notFound');
        if (id === initial.inviter_account_id) inviterActive = active;
      }
      if (!await this.lockOrganization(client, initial.organization_id)) throw new MembershipInvitationError('notFound');
      const inviter = await this.roster.lockActiveMembership(transaction, initial.organization_id, initial.inviter_account_id);
      const recipient = await this.roster.lockActiveMembership(transaction, initial.organization_id, accountId);
      await this.lockEmail(client, initial.organization_id, initial.email);
      const invitation = await client.query<{
        id: string; email: string; state: string; expires_at: Date; retention_until: Date | null;
        accepted_account_id: string | null; grants_read: boolean; grants_maintenance: boolean;
      }>(
        `SELECT id, email, state, expires_at, retention_until, accepted_account_id, grants_read, grants_maintenance
         FROM organization_membership_invitations WHERE token_hash = $1 FOR UPDATE`, [tokenHash],
      );
      const row = invitation.rows[0];
      if (!row) throw new MembershipInvitationError('notFound');
      const occurredAt = await this.clock.now(transaction);
      if (row.state === 'accepted' && row.accepted_account_id === accountId && row.retention_until!.getTime() > occurredAt) return true;
      if (!inviterActive || !inviter?.isAdministrator || row.state !== 'active' || row.expires_at.getTime() <= occurredAt) {
        throw new MembershipInvitationError('notFound');
      }
      const account = await client.query<{ email: string }>('SELECT email FROM identity_accounts WHERE id = $1', [accountId]);
      if (!account.rows[0] || account.rows[0].email !== row.email) throw new MembershipInvitationError('notFound');
      if (recipient) throw new MembershipInvitationError('conflict');
      await client.query(
        `INSERT INTO organization_memberships (id, organization_id, account_id, is_administrator, started_at)
         VALUES ($1, $2, $3, false, $4)`, [membershipId, initial.organization_id, accountId, new Date(occurredAt)],
      );
      for (const capability of [
        ...(row.grants_read ? ['read'] : []),
        ...(row.grants_maintenance ? ['maintenance'] : []),
      ]) {
        await client.query('INSERT INTO roster_permissions (membership_id, capability) VALUES ($1, $2)', [membershipId, capability]);
        await client.query(
          `INSERT INTO roster_access_audit
           (organization_id, actor_account_id, target_account_id, action, capability, occurred_at)
           VALUES ($1, $2, $3, 'grant', $4, $5)`,
          [initial.organization_id, initial.inviter_account_id, accountId, capability, new Date(occurredAt)],
        );
      }
      await client.query(
        `UPDATE organization_membership_invitations
         SET state = 'accepted', accepted_account_id = $2, membership_id = $3,
             terminal_at = $4, retention_until = $4::timestamptz + interval '7 days'
         WHERE id = $1`, [row.id, accountId, membershipId, new Date(occurredAt)],
      );
      await this.audit(client, initial.organization_id, row.id, accountId, accountId, 'invitation_accepted', occurredAt, membershipId);
      return true;
    });
  }

  async leave(organizationId: string, accountId: string, occurredAt: number): Promise<void> {
    await this.roster.transaction(async transaction => {
      const client = PgTransaction.clientFor(transaction);
      await this.lockAccount(transaction, accountId);
      if (!await this.lockOrganization(client, organizationId)) throw new MembershipInvitationError('notFound');
      const membership = await this.roster.lockActiveMembership(transaction, organizationId, accountId);
      if (!membership) throw new MembershipInvitationError('notFound');
      if (membership.isAdministrator) {
        const result = await client.query<{ count: string }>(
          `SELECT count(*) FROM organization_memberships
           WHERE organization_id = $1 AND is_administrator AND ended_at IS NULL`, [organizationId],
        );
        if (Number(result.rows[0].count) <= 1) throw new MembershipInvitationError('conflict');
      }
      const capabilities = await this.roster.endMembership(transaction, membership.id, occurredAt);
      for (const capability of capabilities) {
        await client.query(
          `INSERT INTO roster_access_audit
           (organization_id, actor_account_id, target_account_id, action, capability, occurred_at)
           VALUES ($1, NULL, $2, 'membership_end', $3, $4)`,
          [organizationId, accountId, capability, new Date(occurredAt)],
        );
      }
      await this.audit(client, organizationId, membership.id, accountId, accountId, 'membership_left', occurredAt, membership.id);
    });
  }

  private async lockAccount(transaction: Parameters<IRosterAccessPort['lockActiveMembership']>[0], accountId: string): Promise<void> {
    if (!await this.identity.lockAccountAndCheckIfActive(transaction, accountId)) throw new MembershipInvitationError('unauthorized');
  }

  private async lockOrganization(client: ReturnType<typeof PgTransaction.clientFor>, organizationId: string): Promise<boolean> {
    const result = await client.query(
      'SELECT organization_id FROM organization_registrations WHERE organization_id = $1 FOR NO KEY UPDATE', [organizationId],
    );
    return result.rowCount === 1;
  }

  private async requireAdministrator(transaction: Parameters<IRosterAccessPort['lockActiveMembership']>[0], organizationId: string, accountId: string): Promise<void> {
    if (!await this.isAdministrator(transaction, organizationId, accountId)) throw new MembershipInvitationError('notFound');
  }

  private async isAdministrator(transaction: Parameters<IRosterAccessPort['lockActiveMembership']>[0], organizationId: string, accountId: string): Promise<boolean> {
    return (await this.roster.lockActiveMembership(transaction, organizationId, accountId))?.isAdministrator === true;
  }

  private async lockEmail(client: ReturnType<typeof PgTransaction.clientFor>, organizationId: string, email: string): Promise<void> {
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 806))', [`${organizationId}:${email}`]);
  }

  private async terminalize(client: ReturnType<typeof PgTransaction.clientFor>, id: string, state: 'failed' | 'cancelled' | 'superseded', occurredAt: number): Promise<void> {
    await client.query(
      `UPDATE organization_membership_invitations
       SET state = $2, terminal_at = $3, retention_until = $3::timestamptz + interval '7 days',
           idempotency_key = NULL, delivery_ciphertext = NULL, delivery_key_version = NULL,
           delivery_started_at = NULL, delivery_lease_until = NULL
       WHERE id = $1 AND state IN ('pending', 'active')`, [id, state, new Date(occurredAt)],
    );
  }

  private async audit(client: ReturnType<typeof PgTransaction.clientFor>, organizationId: string, invitationId: string, actorAccountId: string, targetAccountId: string | null, action: string, occurredAt: number, membershipId: string | null = null): Promise<void> {
    await client.query(
      `INSERT INTO organization_membership_invitation_audit
       (organization_id, invitation_id, actor_account_id, target_account_id, membership_id, action, occurred_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [organizationId, invitationId, actorAccountId, targetAccountId, membershipId, action, new Date(occurredAt)],
    );
  }
}
