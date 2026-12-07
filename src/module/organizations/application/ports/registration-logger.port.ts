export const REGISTRATION_LOGGER = Symbol('REGISTRATION_LOGGER');

export interface RegistrationLogEntry {
  event: string;
  message: string;
}

export interface RegistrationLogger {
  info(entry: RegistrationLogEntry): void;
  debug(entry: RegistrationLogEntry): void;
  verbose(entry: RegistrationLogEntry): void;
  warn(entry: RegistrationLogEntry): void;
  error(entry: RegistrationLogEntry): void;
  fatal(entry: RegistrationLogEntry): void;
}
