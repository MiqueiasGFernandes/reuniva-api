import { AsyncLocalStorage } from 'node:async_hooks';
import type { LogLevel } from '@nestjs/common';

export const requestContext = new AsyncLocalStorage<string>();

const levels: LogLevel[] = ['fatal', 'error', 'warn', 'log', 'debug', 'verbose'];

export function logLevelsFor(value: string): LogLevel[] {
  const index = levels.indexOf(value.toLowerCase() as LogLevel);
  if (index < 0) throw new Error('LOG_LEVEL inválido');
  return levels.slice(0, index + 1);
}
