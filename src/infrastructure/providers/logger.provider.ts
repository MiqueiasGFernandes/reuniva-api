import { Logger } from '@nestjs/common';
import {
  APPLICATION_LOGGER,
  type ApplicationLogEntry,
  type IApplicationLoggerPort,
} from '../../application/ports/logger.port';
import { requestContext } from '../../observability';

const logger = new Logger();
const context = (entry: ApplicationLogEntry) => ({ ...entry, requestId: requestContext.getStore() ?? null });

export const applicationLoggerProvider = {
  provide: APPLICATION_LOGGER,
  useValue: {
    log: (entry: ApplicationLogEntry) => logger.log(context(entry), entry.context),
    debug: (entry: ApplicationLogEntry) => logger.debug(context(entry), entry.context),
    verbose: (entry: ApplicationLogEntry) => logger.verbose(context(entry), entry.context),
    warn: (entry: ApplicationLogEntry) => logger.warn(context(entry), entry.context),
    error: (entry: ApplicationLogEntry) => logger.error(context(entry), entry.context),
    fatal: (entry: ApplicationLogEntry) => logger.fatal(context(entry), entry.context),
  } satisfies IApplicationLoggerPort,
};
