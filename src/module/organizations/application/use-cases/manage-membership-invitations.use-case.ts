import { Inject, Injectable } from '@nestjs/common';
import { isEmail } from 'class-validator';
import { APPLICATION_LOGGER, type IApplicationLoggerPort } from '../../../../application/ports/logger.port';
import { ACCESS_TOKEN_PORT, type IAccessTokenPort } from '../../../identity/application/ports/access-token.port';
import { IDENTITY_ACCOUNT_REPOSITORY, type IIdentityAccountRepositoryPort } from '../../../identity/application/ports/identity-account.repository';
import { EmailDeliveryRejectedError, EMAIL_GATEWAY, type IEmailGatewayPort } from '../../../identity/application/ports/email-gateway.port';
import { IDENTIFIER_PORT, type IIdentifierPort } from '../../../identity/application/ports/identifier.port';
import { MembershipInvitationError } from '../../domain/exceptions/membership-invitation.error';
import type { IManageMembershipInvitationsUseCase, ManageMembershipInvitationsCommand, ManageMembershipInvitationsResult } from '../../domain/use-cases/manage-membership-invitations.use-case';
import { MEMBERSHIP_INVITATION_SECRET, type IMembershipInvitationSecretPort } from '../ports/membership-invitation-secret.port';
import { MEMBERSHIP_INVITATIONS, type IMembershipInvitationsPort } from '../ports/membership-invitations.port';
import { START_ACCOUNT_INVITATION, type IStartAccountInvitationPort } from '../ports/start-account-invitation.port';
import { REGISTRATION_CLOCK, type IClockPort } from '../ports/registration-clock.port';
import { REGISTRATION_IDENTITY, type IRegistrationIdentityPort } from '../ports/registration-identity.port';

const invitationLifetimeMs = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class ManageMembershipInvitationsUseCase implements IManageMembershipInvitationsUseCase {
  constructor(
    @Inject(MEMBERSHIP_INVITATIONS) private readonly invitations: IMembershipInvitationsPort,
    @Inject(MEMBERSHIP_INVITATION_SECRET) private readonly secrets: IMembershipInvitationSecretPort,
    @Inject(IDENTIFIER_PORT) private readonly identifiers: IIdentifierPort,
    @Inject(ACCESS_TOKEN_PORT) private readonly tokens: IAccessTokenPort,
    @Inject(EMAIL_GATEWAY) private readonly emailGateway: IEmailGatewayPort,
    @Inject(REGISTRATION_IDENTITY) private readonly identity: IRegistrationIdentityPort,
    @Inject(IDENTITY_ACCOUNT_REPOSITORY) private readonly accounts: IIdentityAccountRepositoryPort,
    @Inject(REGISTRATION_CLOCK) private readonly clock: IClockPort,
    @Inject(START_ACCOUNT_INVITATION) private readonly accountInvitation: IStartAccountInvitationPort,
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
  ) {}

  async execute(command: ManageMembershipInvitationsCommand): Promise<ManageMembershipInvitationsResult> {
    switch (command.action) {
      case 'issue': return this.issue(command);
      case 'status': return this.status(command);
      case 'startAccount': return this.startAccount(command.token);
      case 'accept': return this.accept(command.token, command.authorization);
      case 'cancel': return this.cancel(command);
    }
  }

  private async issue(command: Extract<ManageMembershipInvitationsCommand, { action: 'issue' }>) {
    const email = command.email.trim().toLowerCase();
    const permissions = new Set(command.permissions);
    if (!isEmail(email) || permissions.size !== command.permissions.length || permissions.size === 0) {
      throw new MembershipInvitationError('badRequest');
    }
    const publicUrl = process.env.IDENTITY_INVITATION_PUBLIC_URL;
    if (!publicUrl) throw new MembershipInvitationError('deliveryFailed');
    let baseUrl: URL;
    try {
      baseUrl = new URL(publicUrl);
    } catch {
      throw new MembershipInvitationError('deliveryFailed');
    }
    if ((baseUrl.protocol !== 'https:' && !(baseUrl.protocol === 'http:' && baseUrl.hostname === '127.0.0.1')) || baseUrl.username || baseUrl.password) {
      throw new MembershipInvitationError('deliveryFailed');
    }
    const invitationId = this.identifiers.generate<string>();
    const token = this.tokens.generate();
    const createdAt = await this.clock.now();
    const expiresAt = createdAt + invitationLifetimeMs;
    const invitationLink = new URL('/api/v1/membership-invitations/acceptances', baseUrl);
    invitationLink.hash = token;
    const message = {
      to: email,
      subject: 'Convite para participar de uma igreja no Reuniva',
      from: process.env.IDENTITY_INVITATION_FROM,
      text: `Você recebeu um convite para participar de uma igreja no Reuniva.\n\nUse o link para aceitar o convite após entrar na sua conta. Se ainda não tiver uma conta, use a opção de criação de conta nesta página. O link expira em sete dias.\n\n${invitationLink.href}`,
    };
    const protectedDelivery = this.secrets.protect(JSON.stringify(message));
    const idempotencyKey = `organization-membership-invitation/${invitationId}`;
    await this.invitations.reserve({
      id: invitationId,
      organizationId: command.organizationId,
      email,
      inviterAccountId: await this.authenticatedAccount(command.authorization),
      grantsRead: permissions.has('read'),
      grantsMaintenance: permissions.has('maintenance'),
      tokenHash: this.secrets.hash(token),
      idempotencyKey,
      encryptedMessage: protectedDelivery.ciphertext,
      keyVersion: protectedDelivery.keyVersion,
      occurredAt: createdAt,
      expiresAt,
    });
    try {
      await this.emailGateway.send(message, idempotencyKey);
    } catch (error) {
      if (error instanceof EmailDeliveryRejectedError) {
        await this.invitations.fail(invitationId, await this.clock.now());
        throw new MembershipInvitationError('deliveryFailed');
      }
      await this.invitations.release(invitationId);
      this.logger.warn({ context: ManageMembershipInvitationsUseCase.name, event: 'membership_invitation_delivery_pending', message: 'O envio do convite será retomado.' });
      return { statusCode: 202 as const, invitationId, expiresAt: new Date(expiresAt).toISOString() };
    }
    let activated = false;
    try {
      activated = await this.invitations.activate(invitationId, await this.clock.now());
    } catch {
      await this.invitations.release(invitationId);
    }
    if (activated) this.logger.log({ context: ManageMembershipInvitationsUseCase.name, event: 'membership_invitation_issued', message: 'Convite organizacional enviado.' });
    return { statusCode: activated ? 201 as const : 202 as const, invitationId, expiresAt: new Date(expiresAt).toISOString() };
  }

  private async status(command: Extract<ManageMembershipInvitationsCommand, { action: 'status' }>) {
    const actor = await this.authenticatedAccount(command.authorization);
    const result = await this.invitations.status(command.organizationId, command.invitationId, actor);
    if (!result) throw new MembershipInvitationError('notFound');
    this.logger.debug({ context: ManageMembershipInvitationsUseCase.name, event: 'membership_invitation_status_viewed', message: 'Estado de convite organizacional consultado.' });
    return result.status === 'failed' ? { ...result, message: 'Envie um novo convite.' } : result;
  }

  private async startAccount(token: string) {
    const invitation = await this.invitations.findActiveByToken(this.secrets.hash(token), await this.clock.now());
    if (!invitation) throw new MembershipInvitationError('notFound');
    if (!await this.accounts.findByEmail(invitation.email)) {
      try {
        await this.accountInvitation.execute(invitation.email, process.env.IDENTITY_INVITATION_PUBLIC_URL ?? '');
      } catch {
        // The response is deliberately the same for known and unknown accounts.
      }
    }
    return { statusCode: 202 as const, message: 'Se necessário, enviaremos instruções para o endereço do convite.' };
  }

  private async accept(token: string, authorization?: string): Promise<void> {
    const accountId = await this.authenticatedAccount(authorization);
    const membershipId = this.identifiers.generate<string>();
    await this.invitations.accept(this.secrets.hash(token), accountId, membershipId);
    this.logger.log({ context: ManageMembershipInvitationsUseCase.name, event: 'membership_invitation_accepted', message: 'Convite organizacional aceito.' });
  }

  private async cancel(command: Extract<ManageMembershipInvitationsCommand, { action: 'cancel' }>): Promise<void> {
    const actor = await this.authenticatedAccount(command.authorization);
    await this.invitations.cancel(command.organizationId, command.invitationId, actor, await this.clock.now());
    this.logger.log({ context: ManageMembershipInvitationsUseCase.name, event: 'membership_invitation_cancelled', message: 'Convite organizacional cancelado.' });
  }

  private async authenticatedAccount(authorization?: string): Promise<string> {
    const accountId = await this.identity.authenticate(authorization);
    if (!accountId) throw new MembershipInvitationError('unauthorized');
    return accountId;
  }
}
