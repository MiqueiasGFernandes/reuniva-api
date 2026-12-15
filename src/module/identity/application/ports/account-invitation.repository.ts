import type { AccountEntity } from '../../domain/entities/account.entity';

export const ACCOUNT_INVITATIONS = Symbol('ACCOUNT_INVITATIONS');

export interface InvitationReservation {
  id: string;
  email: string;
}

export interface IAccountInvitationRepository {
  reserve(email: string, token: string): Promise<InvitationReservation>;
  publish(reservation: InvitationReservation): Promise<boolean>;
  reject(reservation: InvitationReservation): Promise<void>;
  confirm(token: string, create: (email: string) => Promise<AccountEntity>): Promise<boolean>;
}
