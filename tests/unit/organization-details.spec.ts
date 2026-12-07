import { createOrganizationDetailsFixture } from '../../test/setup/organization-details.fixture';
import { OrganizationDetails } from '../../src/module/organizations/domain/value-objects/organization-details';

describe('OrganizationDetails', () => {
  it('creates immutable normalized details in the original serialization order', () => {
    const expected = createOrganizationDetailsFixture();
    const result = OrganizationDetails.create({
      name: ` ${expected.name} `,
      municipality: ` ${expected.municipality} `,
      stateCode: ` ${expected.stateCode} `,
      email: ` ${expected.email} `,
      phone: ` ${expected.phone} `,
    });

    expect(result.kind).toBe('valid');
    if (result.kind !== 'valid') throw new Error('Expected valid organization details');
    expect(Object.isFrozen(result.details)).toBe(true);
    expect(JSON.stringify(result.details)).toBe(JSON.stringify(expected));
  });

  it('reports all invalid fields in the registration validation order', () => {
    expect(OrganizationDetails.create({
      ...createOrganizationDetailsFixture(),
      name: ' ',
      municipality: 'São\u0000 Paulo',
      stateCode: 'XX',
      email: 'contato',
    })).toEqual({
      kind: 'invalid',
      fields: ['name', 'municipality', 'stateCode', 'email'],
    });
  });
});
