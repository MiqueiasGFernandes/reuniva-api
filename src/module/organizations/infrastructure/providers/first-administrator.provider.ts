import { REGISTRATION_DESIGNATION } from '../../application/ports/registration-designation.port';
import { PgFirstAdministratorRepository } from '../pg-first-administrator.repository';

export const firstAdministratorProvider = {
  provide: REGISTRATION_DESIGNATION,
  useExisting: PgFirstAdministratorRepository,
};
