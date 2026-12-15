import { createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { REGISTRATION_MAC_KEYS, type RegistrationMacKeysDto } from '../../../organizations/application/dtos/registration-mac-keys.dto';
import type { IRecoveryTokenPort } from '../../application/ports/recovery-token.port';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class RecoveryTokenAdapter implements IRecoveryTokenPort {
  constructor(@Inject(REGISTRATION_MAC_KEYS) private readonly macKeys: RegistrationMacKeysDto) {}

  derive(intentId: string, keyVersion: number): string {
    const key = this.macKeys.keys.get(keyVersion);
    if (!UUID_PATTERN.test(intentId) || !Number.isSafeInteger(keyVersion) || keyVersion < 1 || !key || key.length !== 32) {
      throw new Error('Invalid recovery token input');
    }
    return createHmac('sha256', key).update(`identity-recovery:${intentId}`).digest('base64url');
  }
}
