import { createOrganizationDetailsFixture } from '../../test/setup/organization-details.fixture';
import { OrganizationDetailsMapper } from '../../src/module/organizations/application/mappers/organization-details.mapper';

it('returns domain validation failures to its caller', () => {
  const result = new OrganizationDetailsMapper().toDomain({
    ...createOrganizationDetailsFixture(),
    stateCode: 'XX',
  });

  expect(result).toEqual({ kind: 'invalid', fields: ['stateCode'] });
});
