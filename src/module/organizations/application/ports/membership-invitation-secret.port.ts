export const MEMBERSHIP_INVITATION_SECRET = Symbol('MEMBERSHIP_INVITATION_SECRET');

export interface IMembershipInvitationSecretPort {
  hash(token: string): Buffer;
  protect(value: string): { ciphertext: Buffer; keyVersion: number };
  reveal(ciphertext: Buffer, keyVersion: number): string;
}
