import { Logger } from '@nestjs/common';
import { REGISTRATION_LOGGER, type RegistrationLogEntry, type RegistrationLogger } from '../../application/ports/registration-logger.port';
import { requestContext } from '../../../../observability';

const logger = new Logger('OrganizationRegistration');
const context = (entry: RegistrationLogEntry) => ({ ...entry, requestId: requestContext.getStore() ?? null });

export const registrationLoggerProvider = {
  provide: REGISTRATION_LOGGER,
  useValue: {
    info: (entry: RegistrationLogEntry) => logger.log(context(entry)),
    debug: (entry: RegistrationLogEntry) => logger.debug(context(entry)),
    verbose: (entry: RegistrationLogEntry) => logger.verbose(context(entry)),
    warn: (entry: RegistrationLogEntry) => logger.warn(context(entry)),
    error: (entry: RegistrationLogEntry) => logger.error(context(entry)),
    fatal: (entry: RegistrationLogEntry) => logger.fatal(context(entry)),
  } satisfies RegistrationLogger,
};
