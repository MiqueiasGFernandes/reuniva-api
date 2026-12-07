import { createOrganizationDetailsFixture } from '../../test/setup/organization-details.fixture';
import { faker } from '@faker-js/faker';
import { startOrganizationE2e } from '../../test/setup/organization-e2e';

describe('registration replay contract', () => {
  let context: Awaited<ReturnType<typeof startOrganizationE2e>>;

  beforeAll(async () => { context = await startOrganizationE2e(); });
  afterAll(async () => { await context?.close(); });

  it('returns current details, scopes keys by account and rejects changed or expired requests', async () => {
    const key = faker.string.uuid();
    const original = createOrganizationDetailsFixture();
    const path = `${context.url}/api/v1/organization-registrations`;
    const post = (organization = original, account = 'owner') => fetch(path, {
      method: 'POST',
      headers: { Authorization: `Bearer ${account}`, 'Idempotency-Key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ organization, acceptedTerms: true }),
    });
    const created = await post();
    expect(created.status).toBe(201);
    const pending = await created.json();
    const deadline = context.clock.time.getTime() + 720 * 60 * 60 * 1000;
    expect(pending.expiresAt).toBe(new Date(deadline).toISOString());
    const corrected = { ...original, name: faker.company.name() };
    const put = await fetch(`${path}/${pending.organizationId}`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify(corrected),
    });
    expect(put.status).toBe(200);
    const replay = await post({ ...original, name: `  ${original.name}  ` });
    expect(replay.status).toBe(200);
    expect(await replay.json()).toEqual({ ...pending, organization: corrected });
    const conflict = await post(corrected);
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toMatchObject({ code: 'IDEMPOTENCY_CONFLICT' });
    const independent = await post(original, 'other');
    expect(independent.status).toBe(201);
    expect((await independent.json()).organizationId).not.toBe(pending.organizationId);
    const registrationPath = `${path}/${pending.organizationId}`;
    const headers = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
    context.clock.time = new Date(deadline - 1);
    const beforeDeadline = await fetch(registrationPath, { headers });
    expect(beforeDeadline.status).toBe(200);
    expect(await beforeDeadline.json()).toEqual({ ...pending, organization: corrected });

    context.clock.time = new Date(deadline);
    for (const method of ['GET', 'PUT']) {
      const response = await fetch(registrationPath, {
        method,
        headers,
        body: method === 'PUT' ? JSON.stringify(corrected) : undefined,
      });
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({ code: 'REGISTRATION_NOT_FOUND' });
    }
    const expired = await post();
    expect(expired.status).toBe(409);
    expect(await expired.json()).toMatchObject({ code: 'REGISTRATION_EXPIRED' });
  });
});
