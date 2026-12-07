import { createOrganizationDetailsFixture } from '../setup/organization-details.fixture';
import { faker } from '@faker-js/faker';
import { CompleteOrganizationRegistrationUseCase } from '@organizations/application/use-cases/complete-organization-registration.use-case';
import { startOrganizationE2e } from '../setup/organization-e2e';

describe('organization isolation', () => {
  let context: Awaited<ReturnType<typeof startOrganizationE2e>>;

  beforeAll(async () => { context = await startOrganizationE2e(); });
  afterAll(async () => { await context?.close(); });

  it('assigns separate IDs to identical details and preserves the first organization’s roll', async () => {
    const path = `${context.url}/api/v1/organization-registrations`;
    const organization = createOrganizationDetailsFixture();
    const create = async (account: string) => {
      const response = await fetch(path, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${account}`, 'Idempotency-Key': faker.string.uuid(), 'Content-Type': 'application/json',
        },
        body: JSON.stringify({ organization, acceptedTerms: true }),
      });
      expect(response.status).toBe(201);
      return (await response.json()).organizationId as string;
    };
    const first = await create('owner');
    expect(await context.app.get(CompleteOrganizationRegistrationUseCase).execute('owner', first)).toBe(true);
    await context.pool.query('CREATE TABLE test_roll (organization_id uuid NOT NULL, member_id uuid PRIMARY KEY)');
    const member = faker.string.uuid();
    await context.pool.query('INSERT INTO test_roll VALUES ($1, $2)', [first, member]);

    const second = await create('other');
    expect(second).not.toBe(first);
    const complete = context.app.get(CompleteOrganizationRegistrationUseCase);
    for (const id of [second, faker.string.uuid()]) {
      await expect(complete.execute('owner', id)).rejects.toMatchObject({ code: 'REGISTRATION_NOT_FOUND' });
    }
    expect((await context.pool.query(
      'SELECT state FROM organization_registrations WHERE organization_id = $1', [second],
    )).rows).toEqual([{ state: 'pending' }]);
    expect((await context.pool.query(
      'SELECT 1 FROM test_designations WHERE organization_id = $1', [second],
    )).rowCount).toBe(0);
    expect(await complete.execute('other', second)).toBe(true);

    for (const method of ['GET', 'PUT']) {
      const response = await fetch(`${path}/${second}`, {
        method,
        headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
        body: method === 'PUT' ? JSON.stringify(organization) : undefined,
      });
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({ code: 'REGISTRATION_NOT_FOUND' });
    }

    // The roll fixture recognizes only the active account designated for that organization.
    const roll = async (account: string, id: string) => {
      const result = await context.pool.query(
        `SELECT r.member_id FROM test_designations d
         JOIN test_accounts a ON a.id = d.account_id AND a.active
         LEFT JOIN test_roll r ON r.organization_id = d.organization_id
         WHERE d.account_id = $1 AND d.organization_id = $2`, [account, id],
      );
      if (!result.rows.length) return undefined;
      return result.rows.flatMap(row => row.member_id ? [row.member_id] : []);
    };
    expect(await roll('owner', first)).toEqual([member]);
    expect(await roll('other', second)).toEqual([]);
    expect(await roll('owner', second)).toBeUndefined();
  });
});
