import { createOrganizationDetailsFixture } from '../setup/organization-details.fixture';
import { faker } from '@faker-js/faker';
import { CompleteOrganizationRegistrationUseCase } from '@organizations/application/use-cases/complete-organization-registration.use-case';
import { CloseRequestingAccountUseCase } from '@organizations/application/use-cases/close-requesting-account.use-case';
import { ExpireOverdueRegistrationRequestsUseCase } from '@organizations/application/use-cases/expire-overdue-registration-requests.use-case';
import { PgRegistrationTransaction } from '@organizations/infrastructure/pg-organization-registration.repository';
import { startOrganizationE2e } from '../setup/organization-e2e';

describe('registration lifecycle', () => {
  let context: Awaited<ReturnType<typeof startOrganizationE2e>>;

  beforeEach(async () => { context = await startOrganizationE2e(); });
  afterEach(async () => { await context?.close(); });

  async function create(account = 'owner') {
    const response = await fetch(`${context.url}/api/v1/organization-registrations`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${account}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': faker.string.uuid(),
      },
      body: JSON.stringify({
        organization: createOrganizationDetailsFixture(),
        acceptedTerms: true,
      }),
    });
    expect(response.status).toBe(201);
    return response.json();
  }

  it('discards the data at the exact deadline and rejects late designation', async () => {
    const registration = await create();
    const willBeDiscarded = await create();
    context.clock.time = new Date(registration.expiresAt);
    await expect(context.app.get(CompleteOrganizationRegistrationUseCase).execute('owner', registration.organizationId))
      .rejects.toMatchObject({ code: 'REGISTRATION_EXPIRED' });
    await expect(context.app.get(CompleteOrganizationRegistrationUseCase).execute('owner', registration.organizationId))
      .rejects.toMatchObject({ code: 'REGISTRATION_NOT_FOUND' });
    expect(await context.app.get(ExpireOverdueRegistrationRequestsUseCase).execute()).toMatchObject({ count: 1, failed: 0 });
    const { rows } = await context.pool.query(
      "SELECT * FROM organization_registrations WHERE state = 'expired'",
    );
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(Object.keys(row).filter(key => row[key] !== null).sort()).toEqual([
        'idempotency_key', 'requester_account_id', 'state',
      ]);
    }
    const path = `${context.url}/api/v1/organization-registrations/${registration.organizationId}`;
    const headers = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
    expect((await fetch(path, { headers })).status).toBe(404);
    const correction = await fetch(path, {
      method: 'PUT', headers, body: JSON.stringify(registration.organization),
    });
    expect(correction.status).toBe(404);
    const purged = await context.pool.query(
      'SELECT 1 FROM organization_registrations WHERE organization_id = $1', [willBeDiscarded.organizationId],
    );
    expect(purged.rowCount).toBe(0);
  });

  it('rolls back designation when the deadline passes during the operation', async () => {
    const registration = await create();
    const deadline = new Date(registration.expiresAt);
    context.clock.time = new Date(deadline.getTime() - 1);
    context.controls.onDesignation = async () => { context.clock.time = deadline; };

    await expect(context.app.get(CompleteOrganizationRegistrationUseCase).execute('owner', registration.organizationId))
      .rejects.toMatchObject({ code: 'REGISTRATION_EXPIRED' });
    expect((await context.pool.query('SELECT * FROM test_designations')).rowCount).toBe(0);
    expect((await context.pool.query('SELECT state, name FROM organization_registrations')).rows)
      .toEqual([{ state: 'expired', name: null }]);
  });

  it('discards other due requests when one account cannot be processed', async () => {
    await create();
    context.clock.time = new Date(context.clock.time.getTime() + 1);
    const other = await create('other');
    await context.pool.query(
      `INSERT INTO organization_registrations (
        requester_account_id, idempotency_key, organization_id, state, identified_at, expires_at,
        accepted_terms, original_request_mac, original_request_mac_key_version,
        name, municipality, state_code, email, phone
      )
      SELECT requester_account_id, gen_random_uuid(), gen_random_uuid(), state, identified_at, expires_at,
        accepted_terms, original_request_mac, original_request_mac_key_version,
        name, municipality, state_code, email, phone
      FROM organization_registrations CROSS JOIN generate_series(1, 100)
      WHERE organization_id = $1`, [other.organizationId],
    );
    context.clock.time = new Date(new Date(other.expiresAt).getTime() + 1);
    const future = await create('other');
    context.clock.time = new Date(other.expiresAt);
    context.controls.beforeAccountLock = accountId => {
      if (accountId === 'owner') throw new Error('Synthetic account lock failure');
    };

    expect(await context.app.get(ExpireOverdueRegistrationRequestsUseCase).execute()).toEqual({
      count: 101, failed: 1, maxDelayMs: 0,
      nextDelayMs: new Date(future.expiresAt).getTime() - context.clock.time.getTime(),
    });
    expect((await context.pool.query(
      `SELECT requester_account_id, state, count(*)::int AS count
       FROM organization_registrations GROUP BY requester_account_id, state
       ORDER BY requester_account_id, state`,
    )).rows).toEqual([
      { requester_account_id: 'other', state: 'expired', count: 101 },
      { requester_account_id: 'other', state: 'pending', count: 1 },
      { requester_account_id: 'owner', state: 'pending', count: 1 },
    ]);
  });

  it('requires an authorized designation and rejects correction after completion', async () => {
    const registration = await create();
    context.controls.allowDesignation = false;
    try {
      await expect(context.app.get(CompleteOrganizationRegistrationUseCase).execute('owner', registration.organizationId))
      .rejects.toMatchObject({ code: 'DESIGNATION_REJECTED' });
    } finally {
      context.controls.allowDesignation = true;
    }
    const path = `${context.url}/api/v1/organization-registrations/${registration.organizationId}`;
    const headers = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
    expect(await (await fetch(path, { headers })).json()).toEqual(registration);
    expect(await context.app.get(CompleteOrganizationRegistrationUseCase).execute('owner', registration.organizationId)).toBe(true);
    expect(await (await fetch(path, { headers })).json()).toEqual({
      organizationId: registration.organizationId, state: 'completed',
    });
    const correction = await fetch(path, {
      method: 'PUT', headers, body: JSON.stringify(registration.organization),
    });
    expect(correction.status).toBe(409);
    expect(await correction.json()).toMatchObject({ code: 'REGISTRATION_ALREADY_COMPLETED' });
  });

  it.each([true, false])('serializes designation and account closure (designation first: %s)', async designationFirst => {
    const registration = await create();
    const other = await create('other');
    const complete = () => context.app.get(CompleteOrganizationRegistrationUseCase).execute('owner', registration.organizationId);
    const reached = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const hold = async () => {
      reached.resolve();
      await release.promise;
    };
    const close = () => context.app.get(CloseRequestingAccountUseCase).execute('owner', async transaction => {
      await PgRegistrationTransaction.clientFor(transaction).query(
        "UPDATE test_accounts SET active = false WHERE id = 'owner'",
      );
      if (!designationFirst) await hold();
    });
    if (designationFirst) context.controls.onDesignation = hold;
    const first = designationFirst ? complete() : close();
    await reached.promise;
    const second = designationFirst ? close() : expect(complete()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    release.resolve();
    const [firstResult] = await Promise.all([first, second]);
    context.controls.onDesignation = undefined;
    if (designationFirst) expect(firstResult).toBe(true);
    const { rows } = await context.pool.query(
      'SELECT state FROM organization_registrations WHERE organization_id = $1', [registration.organizationId],
    );
    expect(rows).toEqual(designationFirst ? [{ state: 'completed' }] : []);
    const retained = await context.pool.query(
      'SELECT state FROM organization_registrations WHERE organization_id = $1', [other.organizationId],
    );
    expect(retained.rows).toEqual([{ state: 'pending' }]);
    const expired = await context.pool.query(
      "SELECT 1 FROM organization_registrations WHERE requester_account_id = 'owner' AND state = 'expired'",
    );
    expect(expired.rowCount).toBe(0);
  });
});
