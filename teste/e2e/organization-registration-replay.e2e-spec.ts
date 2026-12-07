import { createOrganizationDetailsFixture } from '../../test/setup/organization-details.fixture';
import { faker } from '@faker-js/faker';
import { startOrganizationE2e } from '../../test/setup/organization-e2e';

describe('registration retry after a lost response', () => {
  let context: Awaited<ReturnType<typeof startOrganizationE2e>>;

  beforeAll(async () => { context = await startOrganizationE2e(); });
  afterAll(async () => { await context?.close(); });

  it('commits once for simultaneous sends and returns the same ID on retry', async () => {
    const key = faker.string.uuid();
    const path = `${context.url}/api/v1/organization-registrations`;
    const body = JSON.stringify({
      organization: createOrganizationDetailsFixture(),
      acceptedTerms: true,
    });
    const send = (account = 'owner', idempotencyKey = key) => fetch(path, {
      method: 'POST',
      headers: { Authorization: `Bearer ${account}`, 'Idempotency-Key': idempotencyKey, 'Content-Type': 'application/json' },
      body,
    });

    const simultaneous = await Promise.all([send(), send()]);
    expect(simultaneous.map(response => response.status).sort()).toEqual([200, 201]);
    const registrations = await Promise.all(simultaneous.map(response => response.json()));
    const retry = await send('owner', key.toUpperCase());
    expect(retry.status).toBe(200);
    const registration = await retry.json();
    expect(registration.organizationId).toEqual(expect.any(String));
    expect(registrations).toEqual([registration, registration]);
    const { organizationId } = registration;
    const view = await fetch(`${path}/${organizationId}`, { headers: { Authorization: 'Bearer owner' } });
    expect(view.status).toBe(200);
    expect(await view.json()).toEqual(registration);

    const independent = await send('other');
    expect(independent.status).toBe(201);
    expect((await independent.json()).organizationId).not.toBe(organizationId);
    const foreign = await fetch(`${path}/${organizationId}`, { headers: { Authorization: 'Bearer other' } });
    expect(foreign.status).toBe(404);
  });
});
