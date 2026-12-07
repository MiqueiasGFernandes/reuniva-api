import { faker } from '@faker-js/faker';

export function createOrganizationDetailsFixture() {
  return {
    name: faker.company.name(),
    municipality: faker.location.city(),
    stateCode: faker.helpers.arrayElement(['BA', 'MG', 'PE', 'PR', 'RJ', 'SP']),
    email: faker.internet.email(),
    phone: faker.phone.number(),
  };
}
