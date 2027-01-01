import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { startOrganizationMembershipE2e } from '../../setup/organization-membership.fixture';

jest.setTimeout(15_000);

describe('organization membership isolation', () => {
  let context: Awaited<ReturnType<typeof startOrganizationMembershipE2e>>;

  beforeAll(async () => { context = await startOrganizationMembershipE2e(); });
  afterAll(async () => { await context?.close(); });
  afterEach(() => jest.restoreAllMocks());

  function post(path: string, actor: { authorization: string }, body: unknown = {}) {
    return fetch(`${context.url}/api/v1/${path}`, {
      method: 'POST',
      headers: { Authorization: actor.authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  it('does not let an administrator in A inspect or mutate invitations or memberships in B', async () => {
    const organizationSnapshot = await context.pool.query(
      `SELECT id, account_id, is_administrator, ended_at FROM organization_memberships
       WHERE organization_id = $1 ORDER BY id`, [context.organizationB],
    );
    const permissionsSnapshot = await context.pool.query(
      `SELECT permissions.membership_id, permissions.capability FROM roster_permissions AS permissions
       JOIN organization_memberships AS memberships ON memberships.id = permissions.membership_id
       WHERE memberships.organization_id = $1 ORDER BY permissions.membership_id, permissions.capability`,
      [context.organizationB],
    );
    const auditSnapshot = await context.pool.query(
      'SELECT * FROM roster_access_audit WHERE organization_id = $1 ORDER BY id', [context.organizationB],
    );
    const invitationAuditSnapshot = await context.pool.query(
      'SELECT * FROM organization_membership_invitation_audit WHERE organization_id = $1 ORDER BY id', [context.organizationB],
    );
    const errorLog = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    const unauthorizedInvitation = await post(
      `organizations/${context.organizationB}/membership-invitations`,
      context.administratorA,
      { email: 'cross-organization@example.test', permissions: ['read'] },
    );
    expect(unauthorizedInvitation.status).toBe(404);

    const leaveOtherOrganization = await fetch(
      `${context.url}/api/v1/organizations/${context.organizationB}/memberships/current`,
      { method: 'DELETE', headers: { Authorization: context.administratorA.authorization } },
    );
    expect(leaveOtherOrganization.status).toBe(404);

    expect((await context.pool.query(
      `SELECT id, account_id, is_administrator, ended_at FROM organization_memberships
       WHERE organization_id = $1 ORDER BY id`, [context.organizationB],
    )).rows).toEqual(organizationSnapshot.rows);
    expect((await context.pool.query(
      `SELECT permissions.membership_id, permissions.capability FROM roster_permissions AS permissions
       JOIN organization_memberships AS memberships ON memberships.id = permissions.membership_id
       WHERE memberships.organization_id = $1 ORDER BY permissions.membership_id, permissions.capability`,
      [context.organizationB],
    )).rows).toEqual(permissionsSnapshot.rows);
    expect((await context.pool.query(
      'SELECT * FROM roster_access_audit WHERE organization_id = $1 ORDER BY id', [context.organizationB],
    )).rows).toEqual(auditSnapshot.rows);
    expect((await context.pool.query(
      'SELECT * FROM organization_membership_invitation_audit WHERE organization_id = $1 ORDER BY id', [context.organizationB],
    )).rows).toEqual(invitationAuditSnapshot.rows);
    expect(context.messages).toHaveLength(0);
    const logs = JSON.stringify(errorLog.mock.calls);
    expect(logs).not.toContain(context.organizationB);
    expect(logs).not.toContain(context.administratorA.accountId);
    expect(logs).not.toContain('cross-organization@example.test');
  });

  it('uses the same unavailable response for a foreign invitation and an unknown invitation', async () => {
    const issued = await post(`organizations/${context.organizationA}/membership-invitations`, context.administratorA, {
      email: 'member-a@example.test',
      permissions: ['read'],
    });
    expect(issued.status).toBe(201);
    const { invitationId } = await issued.json() as { invitationId: string };
    expect((await context.pool.query(
      `SELECT organization_id, actor_account_id, action FROM organization_membership_invitation_audit
       WHERE organization_id = $1 AND actor_account_id = $2`,
      [context.organizationA, context.administratorA.accountId],
    )).rows).toContainEqual({
      organization_id: context.organizationA,
      actor_account_id: context.administratorA.accountId,
      action: 'invitation_issued',
    });
    const token = new URL(context.messages.at(-1)!.text.match(/https?:\/\/\S+/)![0]).hash.slice(1);
    const foreign = await fetch(
      `${context.url}/api/v1/organizations/${context.organizationA}/membership-invitations/${invitationId}`,
      { headers: { Authorization: context.administratorB.authorization } },
    );
    const unknown = await fetch(
      `${context.url}/api/v1/organizations/${context.organizationB}/membership-invitations/${randomUUID()}`,
      { headers: { Authorization: context.administratorB.authorization } },
    );
    const cancel = await fetch(
      `${context.url}/api/v1/organizations/${context.organizationA}/membership-invitations/${invitationId}`,
      { method: 'DELETE', headers: { Authorization: context.administratorB.authorization } },
    );
    const wrongRecipient = await post('membership-invitations/acceptances', context.invitee, { token });

    expect(foreign.status).toBe(404);
    expect(cancel.status).toBe(404);
    expect(wrongRecipient.status).toBe(404);
    const [foreignBody, unknownBody] = await Promise.all([foreign.json(), unknown.json()]);
    expect(foreignBody).toMatchObject({ type: unknownBody.type, title: unknownBody.title, detail: unknownBody.detail, status: unknownBody.status });
  });
});
