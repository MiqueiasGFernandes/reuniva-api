import { Inject, Injectable } from '@nestjs/common';
import { APPLICATION_LOGGER, type IApplicationLoggerPort } from '../../../../application/ports/logger.port';
import { RosterAccessError } from '../../domain/exceptions/roster-access.error';
import { RosterAccessAction } from '../../domain/use-cases/roster-access.commands';
import type {
  IRevokeOrganizationMembershipUseCase,
  RevokeOrganizationMembershipCommand,
} from '../../domain/use-cases/organization-membership-revocation.use-case';
import { REGISTRATION_CLOCK, type IClockPort } from '../ports/registration-clock.port';
import { REGISTRATION_IDENTITY, type IRegistrationIdentityPort } from '../ports/registration-identity.port';
import { ROSTER_ACCESS, type IRosterAccessPort } from '../ports/roster-access.port';

@Injectable()
export class RevokeOrganizationMembershipUseCase implements IRevokeOrganizationMembershipUseCase {
  constructor(
    @Inject(REGISTRATION_IDENTITY) private readonly identity: IRegistrationIdentityPort,
    @Inject(ROSTER_ACCESS) private readonly access: IRosterAccessPort,
    @Inject(REGISTRATION_CLOCK) private readonly clock: IClockPort,
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
  ) {}

  async execute({ organizationId, targetAccountId, authorization }: RevokeOrganizationMembershipCommand): Promise<void> {
    const authenticatedAccountId = await this.identity.authenticate(authorization);
    if (!authenticatedAccountId) throw new RosterAccessError('unauthorized');
    const actorAccountId = authenticatedAccountId.toLowerCase();
    const targetId = targetAccountId.toLowerCase();
    if (actorAccountId === targetId) throw new RosterAccessError('notFound');

    const audited = await this.access.transaction(async transaction => {
      for (const accountId of [actorAccountId, targetId].sort()) {
        const active = await this.identity.lockAccountAndCheckIfActive(transaction, accountId);
        if (!active) throw new RosterAccessError(accountId === actorAccountId ? 'unauthorized' : 'notFound');
      }
      const organizationLocked = await this.access.lockOrganization(transaction, organizationId);
      if (!organizationLocked) throw new RosterAccessError('notFound');
      const actor = await this.access.lockActiveMembership(transaction, organizationId, actorAccountId);
      // The distinct administrator authorizing the revocation remains active through commit.
      if (!actor?.isAdministrator) throw new RosterAccessError('notFound');
      const target = await this.access.lockActiveMembership(transaction, organizationId, targetId);
      if (!target) throw new RosterAccessError('notFound');

      const occurredAt = await this.clock.now(transaction);
      const capabilities = await this.access.endMembership(transaction, target.id, occurredAt);
      const event = { organizationId, targetAccountId: targetId, occurredAt };
      const results = [await this.access.appendAuditEvent(transaction, {
        ...event, actorAccountId, action: RosterAccessAction.MembershipRevoked, capability: null,
      })];
      for (const capability of capabilities) {
        results.push(await this.access.appendAuditEvent(transaction, {
          ...event, actorAccountId: null, action: RosterAccessAction.MembershipEnd, capability,
        }));
      }
      return results.every(Boolean);
    });

    const context = RevokeOrganizationMembershipUseCase.name;
    if (!audited) this.logger.warn({
      context, event: 'roster_access_audit_failed', message: 'Não foi possível registrar toda a auditoria do encerramento do vínculo.',
    });
    this.logger.log({ context, event: 'organization_membership_revoked', message: 'Vínculo com a igreja encerrado.' });
  }
}
