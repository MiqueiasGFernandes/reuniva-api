export const APPLICATION_LOGGER = Symbol('APPLICATION_LOGGER');

export interface ApplicationLogEntry {
  event: string;
  message: string;
  context: string;
  count?: number;
  maxDelayMs?: number;
}

export interface IApplicationLoggerPort {
  log(entry: ApplicationLogEntry): void;
  debug(entry: ApplicationLogEntry): void;
  verbose(entry: ApplicationLogEntry): void;
  warn(entry: ApplicationLogEntry): void;
  error(entry: ApplicationLogEntry): void;
  fatal(entry: ApplicationLogEntry): void;
}
