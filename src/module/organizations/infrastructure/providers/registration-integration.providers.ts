import {
  REGISTRATION_IDENTITY,
  type IRegistrationIdentityPort,
} from '../../application/ports/registration-identity.port';

export const unavailableRegistrationIdentityProvider = {
  provide: REGISTRATION_IDENTITY,
  useValue: {
    authenticate: async () => null,
    lockAccountAndCheckIfActive: async () => false,
  } satisfies IRegistrationIdentityPort,
};
