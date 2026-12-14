import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { REGISTRATION_REPOSITORY, type OrganizationRegistrationRepository } from '../domain/repositories/organization-registration.repository';
import type { IRosterAccessPort, RosterAccessAuditEvent } from '../application/ports/roster-access.port';
import type { RegistrationTransaction } from '../domain/repositories/registration-transaction';
import { RosterCapability } from '../domain/use-cases/roster-access.commands';
import { PgTransaction } from './pg-transaction';

const auditPageSize = 50;

@Injectable()
export class PgRosterAccessRepository implements IRosterAccessPort {
  constructor(@Inject(REGISTRATION_REPOSITORY) private readonly transactions: OrganizationRegistrationRepository) {}

  transaction<T>(work: (transaction: RegistrationTransaction) => Promise<T>): Promise<T> {
    return this.transactions.transaction(work);
  }

  async lockActiveMembership(transaction: RegistrationTransaction, organizationId: string, accountId: string) {
    const result = await PgTransaction.clientFor(transaction).query<{ id: string; isAdministrator: boolean }>(
      `SELECT id, is_administrator AS "isAdministrator" FROM organization_memberships
       WHERE organization_id = $1 AND account_id = $2 AND ended_at IS NULL FOR UPDATE`,
      [organizationId, accountId],
    );
    return result.rows[0] ?? null;
  }

  async lockOrganization(transaction: RegistrationTransaction, organizationId: string): Promise<boolean> {
    const result = await PgTransaction.clientFor(transaction).query(
      'SELECT organization_id FROM organization_registrations WHERE organization_id = $1 FOR NO KEY UPDATE',
      [organizationId],
    );
    return result.rowCount === 1;
  }

  async endMembership(transaction: RegistrationTransaction, membershipId: string, occurredAt: number) {
    const client = PgTransaction.clientFor(transaction);
    const ended = await client.query(
      'UPDATE organization_memberships SET ended_at = $2 WHERE id = $1 AND ended_at IS NULL',
      [membershipId, new Date(occurredAt)],
    );
    if (ended.rowCount !== 1) throw new Error('Locked membership could not be ended');
    const removed = await client.query<{ capability: RosterCapability }>(
      'DELETE FROM roster_permissions WHERE membership_id = $1 RETURNING capability', [membershipId],
    );
    return removed.rows.map(({ capability }) => capability);
  }

  async findCapabilities(transaction: RegistrationTransaction, membershipId: string): Promise<RosterCapability[]> {
    const result = await PgTransaction.clientFor(transaction).query<{ capability: RosterCapability }>(
      'SELECT capability FROM roster_permissions WHERE membership_id = $1', [membershipId],
    );
    return result.rows.map(row => row.capability);
  }

  async grantCapability(transaction: RegistrationTransaction, membershipId: string, capability: RosterCapability) {
    const result = await PgTransaction.clientFor(transaction).query(
      'INSERT INTO roster_permissions VALUES ($1, $2) ON CONFLICT DO NOTHING', [membershipId, capability],
    );
    return result.rowCount === 1;
  }

  async revokeCapability(transaction: RegistrationTransaction, membershipId: string, capability: RosterCapability) {
    const result = await PgTransaction.clientFor(transaction).query(
      'DELETE FROM roster_permissions WHERE membership_id = $1 AND capability = $2', [membershipId, capability],
    );
    return result.rowCount === 1;
  }

  async appendAuditEvent(transaction: RegistrationTransaction, event: RosterAccessAuditEvent): Promise<boolean> {
    const client = PgTransaction.clientFor(transaction);
    await client.query('SAVEPOINT roster_access_audit');
    try {
      await client.query(
        `INSERT INTO roster_access_audit
         (organization_id, actor_account_id, target_account_id, action, capability, occurred_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [event.organizationId, event.actorAccountId, event.targetAccountId, event.action,
          event.capability, new Date(event.occurredAt)],
      );
    } catch {
      await client.query('ROLLBACK TO SAVEPOINT roster_access_audit');
      await client.query('RELEASE SAVEPOINT roster_access_audit');
      return false;
    }
    await client.query('RELEASE SAVEPOINT roster_access_audit');
    return true;
  }

  async listAuditEvents(transaction: RegistrationTransaction, organizationId: string, cursor?: string) {
    // Cursor is an event identifier. Resolve it inside the church scope before pagination.
    if (cursor !== undefined && (typeof cursor !== 'string' || !/^[1-9][0-9]{0,18}$/.test(cursor))) throw new BadRequestException();
    const client = PgTransaction.clientFor(transaction);
    const boundary = cursor === undefined ? null : (await client.query<{ id: string }>(
      'SELECT id FROM roster_access_audit WHERE organization_id = $1 AND id::text = $2',
      [organizationId, cursor],
    )).rows[0];
    if (cursor !== undefined && !boundary) throw new BadRequestException();
    const result = await client.query<Omit<RosterAccessAuditEvent, 'occurredAt'> & { id: string; occurredAt: Date }>(
      `SELECT id, organization_id AS "organizationId", actor_account_id AS "actorAccountId",
       target_account_id AS "targetAccountId", action, capability, occurred_at AS "occurredAt"
       FROM roster_access_audit WHERE organization_id = $1
       AND ($2::bigint IS NULL OR (occurred_at, id) < (
         SELECT occurred_at, id FROM roster_access_audit WHERE organization_id = $1 AND id = $2
       ))
       ORDER BY occurred_at DESC, id DESC LIMIT $3`,
      [organizationId, boundary?.id ?? null, auditPageSize + 1],
    );
    const page = result.rows.slice(0, auditPageSize);
    return {
      items: page.map(({ id, occurredAt, ...event }) => ({ ...event, occurredAt: occurredAt.getTime() })),
      nextCursor: result.rows.length > auditPageSize ? page[page.length - 1].id : null,
    };
  }
}
