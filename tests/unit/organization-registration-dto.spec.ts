import { validateSync } from 'class-validator';
import { PendingRegistrationDto } from '@organizations/application/dtos/organization-registration.dto';

it('rejects a pending registration without its public fields', () => {
  const dto = Object.assign(new PendingRegistrationDto(), { state: 'pending' });
  expect(validateSync(dto).map(error => error.property).sort()).toEqual(['expiresAt', 'organization', 'organizationId']);
});
