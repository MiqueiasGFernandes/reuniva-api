import { startOrganizationMembershipE2e } from '../../setup/organization-membership.fixture';

jest.setTimeout(15_000);

describe('organization membership invitations', () => {
  let context: Awaited<ReturnType<typeof startOrganizationMembershipE2e>>;
  const password = 'synthetic invitation account password';

  beforeAll(async () => { context = await startOrganizationMembershipE2e(); });
  afterAll(async () => { await context?.close(); });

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

  async function invite(email: string, permissions: string[] = ['read', 'maintenance']) {
    const response = await post(
      `organizations/${context.organizationA}/membership-invitations`,
      { email, permissions },
      context.administratorA.authorization,
    );
    expect(response.status).toBe(201);
    const invitation = await response.json() as { invitationId: string; expiresAt: string };
    const delivery = context.messages.at(-1)!;
    expect(delivery.to).toBe(email);
    const link = new URL(delivery.text.match(/https?:\/\/\S+/)![0]);
    return { ...invitation, link, token: link.hash.slice(1) };
  }

  it('rejects malformed request bodies before dispatching an invitation action', async () => {
    const issuePath = `organizations/${context.organizationA}/membership-invitations`;
    const overpost = await post(issuePath, {
      email: context.invitee.email, permissions: ['read'], action: 'accept',
    }, context.administratorA.authorization);
    const invalidToken = await post('membership-invitations/account-requests', { token: 42 });
    expect(overpost.status).toBe(400);
    expect(invalidToken.status).toBe(400);
    expect(context.messages).toHaveLength(0);
  });

  it('lets an existing account accept once and activates only the selected permissions', async () => {
    const email = context.invitee.email;
    const invitation = await invite(email);
    const page = await fetch(invitation.link);
    expect(page.status).toBe(200);
    expect(page.headers.get('cache-control')).toBe('no-store');
    expect(page.headers.get('content-security-policy')).toContain("connect-src 'self'");
    const html = await page.text();
    expect(html).toContain('Entrar e aceitar');
    expect(html).toContain('Criar conta');
    expect(html).not.toContain(invitation.token);
    const accepted = await post('membership-invitations/acceptances', { token: invitation.token }, context.invitee.authorization);
    const repeated = await post('membership-invitations/acceptances', { token: invitation.token }, context.invitee.authorization);
    expect(accepted.status).toBe(204);
    expect(repeated.status).toBe(204);
    const memberships = await context.pool.query(
      `SELECT id, ended_at FROM organization_memberships WHERE organization_id = $1 AND account_id = $2`,
      [context.organizationA, context.invitee.accountId],
    );
    const permissions = await context.pool.query(
      `SELECT capability FROM roster_permissions WHERE membership_id = $1 ORDER BY capability`,
      [memberships.rows[0]?.id],
    );

    expect(memberships.rows).toHaveLength(1);
    expect(permissions.rows.map((row: { capability: string }) => row.capability)).toEqual(['maintenance', 'read']);
    expect(invitation.expiresAt).toBeTruthy();

    const revoked = await fetch(
      `${context.url}/api/v1/organizations/${context.organizationA}/memberships/${context.invitee.accountId}`,
      { method: 'DELETE', headers: { Authorization: context.administratorA.authorization } },
    );
    const oldAcceptance = await post('membership-invitations/acceptances', { token: invitation.token }, context.invitee.authorization);
    const active = await context.pool.query(
      `SELECT 1 FROM organization_memberships WHERE organization_id = $1 AND account_id = $2 AND ended_at IS NULL`,
      [context.organizationA, context.invitee.accountId],
    );
    expect(revoked.status).toBe(204);
    expect(oldAcceptance.status).toBe(204);
    expect(active.rows).toHaveLength(0);
  });

  it('activates only the latest invitation permissions in A and preserves access in B', async () => {
    const email = context.administratorB.email;
    const membershipB = await context.pool.query<{ id: string }>(
      'SELECT id FROM organization_memberships WHERE organization_id = $1 AND account_id = $2 AND ended_at IS NULL',
      [context.organizationB, context.administratorB.accountId],
    );
    await context.pool.query(
      "INSERT INTO roster_permissions (membership_id, capability) VALUES ($1, 'read')",
      [membershipB.rows[0].id],
    );
    const replaced = await invite(email, ['read']);
    const current = await invite(email, ['maintenance']);
    const oldAcceptance = await post('membership-invitations/acceptances', { token: replaced.token }, context.administratorB.authorization);
    const accepted = await post('membership-invitations/acceptances', { token: current.token }, context.administratorB.authorization);
    const membership = await context.pool.query<{ id: string }>(
      'SELECT id FROM organization_memberships WHERE organization_id = $1 AND account_id = $2 AND ended_at IS NULL',
      [context.organizationA, context.administratorB.accountId],
    );
    const permissions = await context.pool.query<{ capability: string }>(
      'SELECT capability FROM roster_permissions WHERE membership_id = $1', [membership.rows[0]?.id],
    );

    expect(oldAcceptance.status).toBe(404);
    expect(accepted.status).toBe(204);
    expect(permissions.rows.map((row) => row.capability)).toEqual(['maintenance']);
    const accessB = await context.pool.query<{ capability: string }>(
      `SELECT permission.capability
       FROM organization_memberships membership
       JOIN roster_permissions permission ON permission.membership_id = membership.id
       WHERE membership.id = $1 AND membership.ended_at IS NULL AND membership.is_administrator`,
      [membershipB.rows[0].id],
    );
    expect(accessB.rows).toEqual([{ capability: 'read' }]);
  });

  it('rejects an expired invitation without creating a membership', async () => {
    const invitation = await invite('expired-member@example.test');
    await context.pool.query(
      `UPDATE organization_membership_invitations
       SET created_at = now() - interval '8 days', expires_at = now() - interval '1 day'
       WHERE id = $1`, [invitation.invitationId],
    );
    const accepted = await post('membership-invitations/acceptances', { token: invitation.token }, context.invitee.authorization);
    const memberships = await context.pool.query(
      'SELECT 1 FROM organization_memberships WHERE organization_id = $1 AND account_id = $2 AND ended_at IS NULL',
      [context.organizationA, context.invitee.accountId],
    );

    expect(accepted.status).toBe(404);
    expect(memberships.rows).toHaveLength(0);
  });

  it('lets the authorized administrator inspect and cancel a pending invitation', async () => {
    const invitation = await invite('pending-member@example.test');
    const status = await fetch(
      `${context.url}/api/v1/organizations/${context.organizationA}/membership-invitations/${invitation.invitationId}`,
      { headers: { Authorization: context.administratorA.authorization } },
    );
    const cancelled = await fetch(
      `${context.url}/api/v1/organizations/${context.organizationA}/membership-invitations/${invitation.invitationId}`,
      { method: 'DELETE', headers: { Authorization: context.administratorA.authorization } },
    );
    const acceptance = await post('membership-invitations/acceptances', { token: invitation.token }, context.invitee.authorization);

    expect(status.status).toBe(200);
    expect((await status.json() as { status: string }).status).toBe('active');
    expect(cancelled.status).toBe(204);
    expect(acceptance.status).toBe(404);
  });

  it('starts IAM-006 from the organizational invite without disclosing account existence', async () => {
    const existingAccountInvitation = await invite(context.accountWithoutMembership.email);
    const newAccountInvitation = await invite('new-person@example.test');
    const existingStart = await post('membership-invitations/account-requests', { token: existingAccountInvitation.token });
    const start = await post('membership-invitations/account-requests', { token: newAccountInvitation.token });
    expect(start.status).toBe(202);
    expect(await start.text()).toBe(await existingStart.text());
    const accountInvitation = context.messages.at(-1)!;
    expect(accountInvitation.to).toBe('new-person@example.test');
    const accountToken = new URL(accountInvitation.text.match(/https?:\/\/\S+/)![0]).hash.slice(1);
    const confirmed = await post('identity/account-invitations/confirmations', { token: accountToken, password });
    const login = await post('identity/sessions', { email: 'new-person@example.test', password });
    const session = await login.json() as { accessToken: string };
    const accepted = await post('membership-invitations/acceptances', { token: newAccountInvitation.token }, `Bearer ${session.accessToken}`);

    expect(confirmed.status).toBe(204);
    expect(login.status).toBe(200);
    expect(accepted.status).toBe(204);
    expect(context.messages.filter((message) => message.to === 'new-person@example.test')).toHaveLength(2);
  });
});
