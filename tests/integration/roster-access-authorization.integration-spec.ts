import { AuthorizeRosterAccessUseCase } from '../../src/module/organizations/application/use-cases/authorize-roster-access.use-case';
import { RosterOperation } from '../../src/module/organizations/domain/use-cases/roster-access.commands';
import { startRosterAccessE2e } from '../setup/roster-access.fixture';

describe('current roster authorization', () => {
  let context: Awaited<ReturnType<typeof startRosterAccessE2e>>;
  beforeEach(async () => { context = await startRosterAccessE2e(); });
  afterEach(async () => { await context?.close(); });

  async function authorize(operation: RosterOperation, organizationId = context.churchA, authorization = context.reader.authorization) {
    return context.app.get(AuthorizeRosterAccessUseCase).execute({ organizationId, authorization, operation }, async () => 'allowed');
  }

  it('allows independent reading and refuses writing or access to another church', async () => {
    await expect(authorize(RosterOperation.Read)).resolves.toBe('allowed');
    await expect(authorize(RosterOperation.Write)).rejects.toMatchObject({ status: 404 });
    await expect(authorize(RosterOperation.Read, context.churchB)).rejects.toMatchObject({ status: 404 });
    await expect(authorize(RosterOperation.Read, context.churchA, context.adminA.authorization)).rejects.toMatchObject({ status: 404 });
  });

  it('includes reading with maintenance and checks withdrawal during the same session', async () => {
    const url = `${context.url}/api/v1/organizations/${context.churchA}/roster-access/${context.secretary.accountId}/maintenance`;
    const headers = { Authorization: context.adminA.authorization };
    expect((await fetch(url, { method: 'PUT', headers })).status).toBe(204);
    await expect(authorize(RosterOperation.Read, context.churchA, context.secretary.authorization)).resolves.toBe('allowed');
    await expect(authorize(RosterOperation.Write, context.churchA, context.secretary.authorization)).resolves.toBe('allowed');
    expect((await fetch(url, { method: 'DELETE', headers })).status).toBe(204);
    await expect(authorize(RosterOperation.Read, context.churchA, context.secretary.authorization)).rejects.toMatchObject({ status: 404 });
    await expect(authorize(RosterOperation.Write, context.churchA, context.secretary.authorization)).rejects.toMatchObject({ status: 404 });
  });

  it('refuses old permissions after membership termination and return', async () => {
    await context.pool.query('UPDATE organization_memberships SET ended_at = now() WHERE account_id = $1', [context.reader.accountId]);
    await expect(authorize(RosterOperation.Read)).rejects.toMatchObject({ status: 404 });
    await context.pool.query(
      `INSERT INTO organization_memberships (id, organization_id, account_id, started_at)
       VALUES (gen_random_uuid(), $1, $2, now())`, [context.churchA, context.reader.accountId],
    );
    await expect(authorize(RosterOperation.Read)).rejects.toMatchObject({ status: 404 });
  });
});
