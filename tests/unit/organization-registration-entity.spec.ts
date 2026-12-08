import { createOrganizationDetailsFixture } from '../setup/organization-details.fixture';
import { faker } from '@faker-js/faker';
import { OrganizationRegistrationEntity, RegistrationState, RegistrationCompletionStatus } from '../../src/module/organizations/domain/entities/organization-registration.entity';
import { OrganizationDetails } from '../../src/module/organizations/domain/value-objects/organization-details';

it('identifies a pending registration with a deadline 720 hours later', () => {
  const details = OrganizationDetails.create(createOrganizationDetailsFixture());
  if (details.kind !== 'valid') throw new Error('Expected valid organization details');
  const identifiedAt = Date.parse('2026-01-01T00:00:00Z');

  const registration = OrganizationRegistrationEntity.identify({
    accountId: faker.string.uuid(),
    idempotencyKey: faker.string.uuid(),
    organizationId: faker.string.uuid(),
    identifiedAt,
    organization: details.details,
    originalRequestMac: Buffer.alloc(32),
    originalRequestMacKeyVersion: 1,
  });

  expect(registration.expirationDelayAt(identifiedAt)).toBeNull();
  expect(registration.expirationDelayAt(Date.parse('2026-01-31T00:00:00Z'))).toBe(0);
  expect(registration.completionStatusAt(identifiedAt)).toBe(RegistrationCompletionStatus.Eligible);
  expect(registration.data.state).toBe(RegistrationState.Pending);
  expect(registration.data).toMatchObject({
    state: 'pending',
    identifiedAt,
    expiresAt: Date.parse('2026-01-31T00:00:00Z'),
  });
  expect(registration.publicDetails()).toMatchObject({
    state: RegistrationState.Pending,
    expiresAt: Date.parse('2026-01-31T00:00:00Z'),
  });
});
