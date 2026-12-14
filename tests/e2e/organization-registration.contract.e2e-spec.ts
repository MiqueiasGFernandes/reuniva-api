import { createOrganizationDetailsFixture } from '../setup/organization-details.fixture';
import { faker } from '@faker-js/faker';
import { startOrganizationE2e } from '../setup/organization-e2e';
import { Logger } from '@nestjs/common';

describe('organization registration HTTP contract', () => {
  let context: Awaited<ReturnType<typeof startOrganizationE2e>>;
  const details = createOrganizationDetailsFixture;

  beforeAll(async () => { context = await startOrganizationE2e(); });
  afterAll(async () => { await context?.close(); });

  function request(
    method: string,
    path = '',
    body?: unknown,
    account = 'owner',
    idempotencyKey: string | null = faker.string.uuid(),
  ) {
    return fetch(`${context.url}/api/v1/organization-registrations${path}`, {
      method,
      headers: {
        ...(account && { Authorization: `Bearer ${account}` }),
        'Content-Type': 'application/json',
        ...(idempotencyKey !== null && { 'Idempotency-Key': idempotencyKey }),
      },
      body: JSON.stringify(body),
    });
  }

  it('correlates the response with the business event without logging registration data', async () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    try {
      const response = await request('POST', '', { organization: details(), acceptedTerms: true });
      const requestId = response.headers.get('x-request-id');
      expect(response.status).toBe(201);
      expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
      expect(log).toHaveBeenCalledWith({
        context: 'SubmitOrganizationRegistrationRequestUseCase',
        event: 'registration_submitted',
        message: 'Solicitação de cadastro recebida e pendente de conclusão.',
        requestId,
      }, 'SubmitOrganizationRegistrationRequestUseCase');
    } finally {
      log.mockRestore();
    }
  });

  it('routes only the supported API version', async () => {
    const resource = '/organization-registrations';
    const versioned = await fetch(`${context.url}/api/v1${resource}`, { method: 'POST' });
    const unversioned = await fetch(`${context.url}/api${resource}`, { method: 'POST' });
    const unsupported = await fetch(`${context.url}/api/v2${resource}`, { method: 'POST' });

    expect(versioned.status).toBe(400);
    expect(unversioned.status).toBe(404);
    expect(unsupported.status).toBe(404);
  });

  it.each(['name', 'municipality', 'stateCode', 'email', 'phone'])(
    'identifies a missing %s', async (field) => {
      const organization: Record<string, string> = details();
      delete organization[field];
      const response = await request('POST', '', { organization, acceptedTerms: true });
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ fields: expect.arrayContaining([field]) });
    },
  );

  it.each([
    { organization: null },
    { organization: ['invalid'] },
    { organization: 'invalid' },
  ])('rejects non-object organization data %p', async ({ organization }) => {
    const response = await request('POST', '', { organization, acceptedTerms: true });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      code: 'VALIDATION_ERROR',
      fields: ['organization'],
    });
  });

  it('requires authentication', async () => {
    const organization = details();
    expect((await request('POST', '', { organization, acceptedTerms: true }, '')).status)
      .toBe(401);
  });

  it.each([null, '', 'not-a-uuid'])('rejects an invalid or missing idempotency key (%p)', async key => {
    const response = await request('POST', '', { organization: details(), acceptedTerms: true }, 'owner', key);

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      code: 'VALIDATION_ERROR',
      fields: ['Idempotency-Key'],
    });
  });

  it.each([undefined, null, false, 'true', 1])('requires literal true for acceptedTerms (%p)', async acceptedTerms => {
    const response = await request('POST', '', { organization: details(), acceptedTerms });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      code: 'VALIDATION_ERROR',
      fields: ['acceptedTerms'],
    });
  });

  it('rejects unknown fields in the registration request', async () => {
    const response = await request('POST', '', {
      organization: details(),
      acceptedTerms: true,
      state: 'completed',
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: 'VALIDATION_ERROR', fields: ['state'] });
  });

  it.each([
    ['name', ' \t\n'],
    ['municipality', '\u00a0'],
    ['stateCode', 'XX'],
    ['email', 'invalid.example'],
    ['phone', ''],
    ['phone', 11999999999],
    ['phone', null],
  ])('rejects invalid %s (%p) on creation and replacement', async (field, value) => {
    const organization = details();
    const invalid = { ...organization, [field]: value };

    const rejected = await request('POST', '', { organization: invalid, acceptedTerms: true });
    expect(rejected.status).toBe(400);
    expect(await rejected.json()).toMatchObject({ code: 'VALIDATION_ERROR', fields: [field] });

    const created = await request('POST', '', { organization, acceptedTerms: true });
    expect(created.status).toBe(201);
    const pending = await created.json();
    const path = `/${pending.organizationId}`;
    const replacement = await request('PUT', path, invalid);
    expect(replacement.status).toBe(400);
    expect(await replacement.json()).toMatchObject({ code: 'VALIDATION_ERROR', fields: [field] });

    const current = await request('GET', path);
    expect(current.status).toBe(200);
    expect(await current.json()).toEqual(pending);
  });

  it.each(['GET', 'PUT'])('returns the same %s response for malformed and unknown IDs', async method => {
    const body = method === 'PUT' ? details() : undefined;
    const malformedId = 'not-a-uuid';
    const unknownId = faker.string.uuid();
    const malformed = await request(method, `/${malformedId}`, body);
    const missing = await request(method, `/${unknownId}`, body);

    expect(malformed.status).toBe(404);
    expect(missing.status).toBe(404);
    const error = await malformed.json();
    expect(error).toMatchObject({ code: 'REGISTRATION_NOT_FOUND' });
    const missingError = await missing.json();
    expect(error.instance).toBe(`/api/v1/organization-registrations/${malformedId}`);
    expect(missingError.instance).toBe(`/api/v1/organization-registrations/${unknownId}`);
    expect({ ...missingError, instance: error.instance }).toEqual(error);
  });

  it('uses the validation error envelope for malformed JSON', async () => {
    const response = await fetch(`${context.url}/api/v1/organization-registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: 'VALIDATION_ERROR', fields: [] });
  });

  it('rejects text that PostgreSQL cannot store', async () => {
    const organization = { ...details(), name: 'Igreja\u0000Exemplo' };
    const response = await request('POST', '', { organization, acceptedTerms: true });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: 'VALIDATION_ERROR', fields: ['name'] });
  });

  it('rejects extra organization fields that could shadow the DTO prototype', async () => {
    const organization = { ...details(), ['__proto__']: {}, constructor: 'invalid', extra: true };
    const response = await request('POST', '', { organization, acceptedTerms: true });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      code: 'VALIDATION_ERROR',
      fields: ['extra'],
    });
  });

  it('creates, reads and corrects a pending request scoped to the owner', async () => {
    const organization = details();
    const created = await request('POST', '', { organization, acceptedTerms: true });
    expect(created.status).toBe(201);
    const pending = await created.json();
    expect(pending).toMatchObject({ state: 'pending', organization });
    const path = `/${pending.organizationId}`;
    expect(created.headers.get('location')).toBe(`/api/v1/organization-registrations${path}`);
    const correction = details();
    for (const method of ['GET', 'PUT']) {
      const body = method === 'PUT' ? correction : undefined;
      const unknownId = faker.string.uuid();
      const forbidden = await request(method, path, body, 'other');
      const missing = await request(method, `/${unknownId}`, body);
      expect(forbidden.status).toBe(404);
      expect(missing.status).toBe(404);
      const forbiddenError = await forbidden.json();
      const missingError = await missing.json();
      expect(forbiddenError).toMatchObject({ type: missingError.type, title: missingError.title, status: missingError.status, detail: missingError.detail, code: missingError.code });
      expect(forbiddenError.instance).toBe(`/api/v1/organization-registrations${path}`);
      expect(missingError.instance).toBe(`/api/v1/organization-registrations/${unknownId}`);
    }
    const invalidCorrection = { ...correction, name: 123, stateCode: 'XX', extra: true };
    const invalid = await request('PUT', path, invalidCorrection);
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({
      code: 'VALIDATION_ERROR',
      fields: expect.arrayContaining(['name', 'extra']),
    });
    const forbiddenInvalid = await request('PUT', path, invalidCorrection, 'other');
    const unknownInvalidId = faker.string.uuid();
    const missingInvalid = await request('PUT', `/${unknownInvalidId}`, invalidCorrection);
    expect(forbiddenInvalid.status).toBe(400);
    expect(missingInvalid.status).toBe(400);
    const forbiddenInvalidError = await forbiddenInvalid.json();
    const missingInvalidError = await missingInvalid.json();
    expect(forbiddenInvalidError).toMatchObject({ type: missingInvalidError.type, title: missingInvalidError.title, status: missingInvalidError.status, detail: missingInvalidError.detail, code: missingInvalidError.code, fields: missingInvalidError.fields });
    expect(forbiddenInvalidError.instance).toBe(`/api/v1/organization-registrations${path}`);
    expect(missingInvalidError.instance).toBe(`/api/v1/organization-registrations/${unknownInvalidId}`);
    expect(await (await request('GET', path)).json()).toEqual(pending);
    const corrected = await request('PUT', path, correction);
    expect(corrected.status).toBe(200);
    expect(await corrected.json()).toEqual({ ...pending, organization: correction });
  });
});
