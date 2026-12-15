import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const localEnvironmentPath = resolve(__dirname, '../../.env');

export function loadLocalEnvironment(): void {
  if (existsSync(localEnvironmentPath)) process.loadEnvFile(localEnvironmentPath);
}
