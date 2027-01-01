import { randomBytes, randomUUID } from 'node:crypto';
import { startOrganizationMembershipE2e } from '../setup/organization-membership.fixture';
import { EmailDeliveryRejectedError } from '../../src/module/identity/application/ports/email-gateway.port';
import { MEMBERSHIP_INVITATIONS, type IMembershipInvitationsPort } from '../../src/module/organizations/application/ports/membership-invitations.port';

jest.setTimeout(15_000);

describe('organization membership invitation transactions', () => {
  let context: Awaited<ReturnType<typeof startOrganizationMembershipE2e>>;
  let nextDeliveryFailure: Error | null;
  let contextStarted = false;

  beforeEach(async () => {
    contextStarted = false;
    nextDeliveryFailure = null;
    context = await startOrganizationMembershipE2e({ deliveryGateway: {
      async send() {
        if (!nextDeliveryFailure) return;
        const error = nextDeliveryFailure;
        nextDeliveryFailure = null;
        throw error;
      },
    } });
    contextStarted = true;
  });
  afterEach(async () => {
    if (contextStarted) {
      contextStarted = false;
      await context.close();
    }
  });

  function post(path: string, body: unknown, authorization?: string) {
    return fetch(`${context.url}/api/v1/${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authorization ? { Authorization: authorization } : {}),
      },
      body: JSON.stringify(body),
    });
  }

  async function issue(email = context.invitee.email) {
    const response = await post(
      `organizations/${context.organizationA}/membership-invitations`,
      { email, permissions: ['read', 'maintenance'] },
      context.administratorA.authorization,
    );
    expect(response.status).toBe(201);
    return new URL(context.messages.at(-1)!.text.match(/https?:\/\/\S+/)![0]).hash.slice(1);
  }

  it('rolls back membership and permission writes if the required audit insert fails', async () => {
    const token = await issue();
    await context.pool.query(`
      CREATE FUNCTION reject_membership_invitation_audit() RETURNS trigger AS $$
      BEGIN
        IF NEW.action = 'invitation_accepted' THEN RAISE EXCEPTION 'synthetic audit failure'; END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
      CREATE TRIGGER reject_membership_invitation_audit
      BEFORE INSERT ON organization_membership_invitation_audit
      FOR EACH ROW EXECUTE FUNCTION reject_membership_invitation_audit();
    `);

    const response = await post('membership-invitations/acceptances', { token }, context.invitee.authorization);
    const memberships = await context.pool.query(
      'SELECT id FROM organization_memberships WHERE organization_id = $1 AND account_id = $2',
      [context.organizationA, context.invitee.accountId],
    );
    const grants = await context.pool.query(
      `SELECT permissions.capability FROM roster_permissions AS permissions
       JOIN organization_memberships AS memberships ON memberships.id = permissions.membership_id
       WHERE memberships.organization_id = $1 AND memberships.account_id = $2`,
      [context.organizationA, context.invitee.accountId],
    );

    expect(response.status).toBeGreaterThanOrEqual(500);
    expect(memberships.rows).toHaveLength(0);
    expect(grants.rows).toHaveLength(0);
  });

  it('serializes concurrent acceptance into one membership, two grants, and one audit event', async () => {
    const token = await issue();
    const responses = await Promise.all([
      post('membership-invitations/acceptances', { token }, context.invitee.authorization),
      post('membership-invitations/acceptances', { token }, context.invitee.authorization),
    ]);
    const membership = await context.pool.query(
      `SELECT id FROM organization_memberships WHERE organization_id = $1 AND account_id = $2 AND ended_at IS NULL`,
      [context.organizationA, context.invitee.accountId],
    );
    const grants = await context.pool.query('SELECT capability FROM roster_permissions WHERE membership_id = $1', [membership.rows[0]?.id]);
    const audit = await context.pool.query(
      `SELECT id FROM organization_membership_invitation_audit
       WHERE organization_id = $1 AND target_account_id = $2 AND action = 'invitation_accepted'`,
      [context.organizationA, context.invitee.accountId],
    );

    expect(responses.map((response) => response.status)).toEqual([204, 204]);
    expect(membership.rows).toHaveLength(1);
    expect(grants.rows).toHaveLength(2);
    expect(audit.rows).toHaveLength(1);
  });

  it('refuses acceptance after the inviting administrator loses authority', async () => {
    const token = await issue();
    await context.pool.query(
      `UPDATE organization_memberships SET ended_at = now()
       WHERE organization_id = $1 AND account_id = $2 AND is_administrator`,
      [context.organizationA, context.administratorA.accountId],
    );

    const response = await post('membership-invitations/acceptances', { token }, context.invitee.authorization);
    const memberships = await context.pool.query(
      'SELECT id FROM organization_memberships WHERE organization_id = $1 AND account_id = $2',
      [context.organizationA, context.invitee.accountId],
    );
    expect(response.status).toBe(404);
    expect(memberships.rows).toHaveLength(0);
  });

  it('acknowledges an earlier acceptance after the inviting administrator loses authority', async () => {
    const token = await issue();
    const accept = () => post('membership-invitations/acceptances', { token }, context.invitee.authorization);
    expect((await accept()).status).toBe(204);
    await context.pool.query(
      'UPDATE organization_memberships SET ended_at = now() WHERE organization_id = $1 AND account_id = $2',
      [context.organizationA, context.administratorA.accountId],
    );
    expect((await accept()).status).toBe(204);
  });

  it('keeps cancellation and acceptance consistent when they race', async () => {
    const token = await issue();
    const invitationId = (await context.pool.query<{ id: string }>(
      'SELECT id FROM organization_membership_invitations WHERE organization_id = $1 ORDER BY created_at DESC LIMIT 1',
      [context.organizationA],
    )).rows[0].id;
    const [cancelled, accepted] = await Promise.all([
      fetch(`${context.url}/api/v1/organizations/${context.organizationA}/membership-invitations/${invitationId}`, {
        method: 'DELETE', headers: { Authorization: context.administratorA.authorization },
      }),
      post('membership-invitations/acceptances', { token }, context.invitee.authorization),
    ]);
    const membership = await context.pool.query(
      `SELECT id FROM organization_memberships WHERE organization_id = $1 AND account_id = $2 AND ended_at IS NULL`,
      [context.organizationA, context.invitee.accountId],
    );
    const invitation = await context.pool.query<{ state: string }>(
      'SELECT state FROM organization_membership_invitations WHERE id = $1', [invitationId],
    );

    expect([cancelled.status, accepted.status]).toContain(204);
    if (invitation.rows[0]?.state === 'accepted') expect(membership.rows).toHaveLength(1);
    else expect(membership.rows).toHaveLength(0);
    expect(invitation.rows[0]?.state).toMatch(/^(accepted|cancelled)$/);
  });

  it('preserves the previous active invitation when the replacement delivery is rejected', async () => {
    const token = await issue();
    const before = await context.pool.query<{ expires_at: Date }>(
      `SELECT expires_at FROM organization_membership_invitations WHERE state = 'active' AND organization_id = $1`,
      [context.organizationA],
    );
    nextDeliveryFailure = new EmailDeliveryRejectedError('synthetic permanent rejection');
    const replacement = await post(
      `organizations/${context.organizationA}/membership-invitations`,
      { email: context.invitee.email, permissions: ['read'] },
      context.administratorA.authorization,
    );
    const active = await context.pool.query<{ expires_at: Date }>(
      `SELECT expires_at FROM organization_membership_invitations WHERE state = 'active' AND organization_id = $1`,
      [context.organizationA],
    );
    const failed = await context.pool.query<{ state: string }>(
      `SELECT state FROM organization_membership_invitations WHERE email = $1 AND organization_id = $2 AND state = 'failed'`,
      [context.invitee.email, context.organizationA],
    );
    const accepted = await post('membership-invitations/acceptances', { token }, context.invitee.authorization);

    expect(replacement.status).toBe(503);
    expect(active.rows[0].expires_at).toEqual(before.rows[0].expires_at);
    expect(failed.rows).toHaveLength(1);
    expect(accepted.status).toBe(204);
  });

  it('retries an accepted provider delivery after restart with the same token, key, and payload', async () => {
    await context.pool.query(`
      CREATE FUNCTION reject_invitation_activation() RETURNS trigger AS $$
      BEGIN
        IF OLD.state = 'pending' AND NEW.state = 'active' THEN RAISE EXCEPTION 'synthetic commit boundary failure'; END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
      CREATE TRIGGER reject_invitation_activation BEFORE UPDATE ON organization_membership_invitations
      FOR EACH ROW EXECUTE FUNCTION reject_invitation_activation();
    `);
    const response = await post(
      `organizations/${context.organizationA}/membership-invitations`,
      { email: context.invitee.email, permissions: ['read'] }, context.administratorA.authorization,
    );
    const firstMessage = context.messages[0];
    expect(response.status).toBe(202);
    expect(firstMessage).toBeDefined();
    await context.pool.query('DROP TRIGGER reject_invitation_activation ON organization_membership_invitations');
    await context.pool.query('DROP FUNCTION reject_invitation_activation()');

    await context.restart({ membershipWorker: true });
    const deadline = Date.now() + 4_000;
    let state: string | undefined;
    while (Date.now() < deadline) {
      state = (await context.pool.query<{ state: string }>(
        `SELECT state FROM organization_membership_invitations WHERE organization_id = $1`, [context.organizationA],
      )).rows[0]?.state;
      if (state === 'active') break;
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    expect(state).toBe('active');
    expect(context.messages).toHaveLength(2);
    expect(context.messages[1].idempotencyKey).toBe(context.messages[0].idempotencyKey);
    expect(context.messages[1].text).toBe(context.messages[0].text);
  }, 15_000);

  it('does not claim expired deliveries beyond a single cleanup batch', async () => {
    const invitations = context.app.get<IMembershipInvitationsPort>(MEMBERSHIP_INVITATIONS);
    const dayMs = 24 * 60 * 60 * 1000;
    const occurredAt = context.clock.time - dayMs;
    for (let index = 0; index < 21; index++) {
      await invitations.reserve({
        id: randomUUID(),
        organizationId: context.organizationA,
        email: `expired-${index}@example.test`,
        inviterAccountId: context.administratorA.accountId,
        grantsRead: true,
        grantsMaintenance: false,
        tokenHash: randomBytes(32),
        idempotencyKey: randomUUID(),
        encryptedMessage: Buffer.from('synthetic delivery'),
        keyVersion: 1,
        occurredAt,
        expiresAt: occurredAt + 7 * dayMs,
      });
    }

    expect(await invitations.claimPending(context.clock.time)).toEqual([]);
    const pending = await context.pool.query("SELECT id FROM organization_membership_invitations WHERE state = 'pending'");
    expect(pending.rows).toHaveLength(1);
  });

  it('deletes terminal invitation data after retention without deleting audit history', async () => {
    const token = await issue();
    const accepted = await post('membership-invitations/acceptances', { token }, context.invitee.authorization);
    expect(accepted.status).toBe(204);
    const invitation = await context.pool.query<{ id: string }>(
      `SELECT id FROM organization_membership_invitations WHERE organization_id = $1 AND state = 'accepted'`,
      [context.organizationA],
    );
    const auditBefore = await context.pool.query(
      'SELECT id FROM organization_membership_invitation_audit WHERE invitation_id = $1', [invitation.rows[0].id],
    );
    await context.pool.query(
      `UPDATE organization_membership_invitations SET terminal_at = now() - interval '8 days',
       retention_until = now() - interval '1 day' WHERE id = $1`,
      [invitation.rows[0].id],
    );
    await context.app.get<IMembershipInvitationsPort>(MEMBERSHIP_INVITATIONS).cleanRetention(Date.now());
    const invitationAfter = await context.pool.query('SELECT 1 FROM organization_membership_invitations WHERE id = $1', [invitation.rows[0].id]);
    const auditAfter = await context.pool.query(
      'SELECT id FROM organization_membership_invitation_audit WHERE invitation_id = $1', [invitation.rows[0].id],
    );

    expect(invitationAfter.rows).toHaveLength(0);
    expect(auditBefore.rows).toHaveLength(2);
    expect(auditAfter.rows).toHaveLength(2);
  });
});
