import {
  REGISTRATION_DESIGNATION,
  type RegistrationDesignation,
} from '../../application/ports/registration-designation.port';
import {
  REGISTRATION_IDENTITY,
  type IRegistrationIdentityPort,
} from '../../application/ports/registration-identity.port';

export const unavailableRegistrationDesignationProvider = {
  provide: REGISTRATION_DESIGNATION,
  useValue: {
    designate: async () => false,
  } satisfies RegistrationDesignation,
};

export const unavailableRegistrationIdentityProvider = {
  provide: REGISTRATION_IDENTITY,
  useValue: {
    authenticate: async () => null,
    lockAccountAndCheckIfActive: async () => false,
  } satisfies IRegistrationIdentityPort,
};
