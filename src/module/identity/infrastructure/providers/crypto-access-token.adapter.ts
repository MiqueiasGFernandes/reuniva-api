import { randomBytes } from 'node:crypto';
import type { IAccessTokenPort } from '../../application/ports/access-token.port';

export class CryptoAccessTokenAdapter implements IAccessTokenPort {
  generate(): string {
    return randomBytes(32).toString('base64url');
  }
}
