import { randomUUID } from 'node:crypto';
import type { IIdentifierPort } from '../../application/ports/identifier.port';

export class UuidIdentifierAdapter implements IIdentifierPort {
  generate<T extends string>(): T {
    return randomUUID() as T;
  }
}
