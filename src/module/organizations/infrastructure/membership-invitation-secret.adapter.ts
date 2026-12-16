import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { REGISTRATION_MAC_KEYS, type RegistrationMacKeysDto } from '../application/dtos/registration-mac-keys.dto';
import type { IMembershipInvitationSecretPort } from '../application/ports/membership-invitation-secret.port';

const initializationVectorSize = 12;
const authenticationTagSize = 16;

@Injectable()
export class MembershipInvitationSecretAdapter implements IMembershipInvitationSecretPort {
  constructor(@Inject(REGISTRATION_MAC_KEYS) private readonly keys: RegistrationMacKeysDto) {}

  hash(token: string): Buffer {
    return createHash('sha256').update(token).digest();
  }

  protect(value: string): { ciphertext: Buffer; keyVersion: number } {
    const keyVersion = this.keys.currentVersion;
    const initializationVector = randomBytes(initializationVectorSize);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey(keyVersion), initializationVector);
    const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return {
      ciphertext: Buffer.concat([initializationVector, cipher.getAuthTag(), encrypted]),
      keyVersion,
    };
  }

  reveal(ciphertext: Buffer, keyVersion: number): string {
    if (ciphertext.length <= initializationVectorSize + authenticationTagSize) throw new Error('Invalid invitation delivery data');
    const initializationVector = ciphertext.subarray(0, initializationVectorSize);
    const authenticationTag = ciphertext.subarray(initializationVectorSize, initializationVectorSize + authenticationTagSize);
    const encrypted = ciphertext.subarray(initializationVectorSize + authenticationTagSize);
    const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey(keyVersion), initializationVector);
    decipher.setAuthTag(authenticationTag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  }

  private encryptionKey(version: number): Buffer {
    const key = this.keys.keys.get(version);
    if (!key || key.length !== 32) throw new Error('Invitation encryption key unavailable');
    return Buffer.from(hkdfSync('sha256', key, Buffer.alloc(0), 'reuniva:organization-membership-invitation:v1', 32));
  }
}
