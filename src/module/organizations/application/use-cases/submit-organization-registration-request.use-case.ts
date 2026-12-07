import { OrganizationDetailsResult } from '../../domain/value-objects/organization-details';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  REGISTRATION_REPOSITORY,
  type OrganizationRegistrationRepository,
} from '../ports/organization-registration.repository';
import {
  REGISTRATION_IDENTITY,
  type IRegistrationIdentityPort,
} from '../ports/registration-identity.port';
import {
  REGISTRATION_CLOCK,
  type RegistrationClock,
} from '../ports/registration-clock.port';
import {
  REGISTRATION_MAC_KEYS,
  type RegistrationMacKeysDto,
} from '../dtos/registration-mac-keys.dto';
import { InvalidRegistration } from '../exceptions/invalid-registration';
import { OrganizationDetailsMapper } from '../mappers/organization-details.mapper';
import type { OrganizationDetails } from '../../domain/value-objects/organization-details';
import { RegistrationIdempotencyKey } from '../../domain/value-objects/registration-idempotency-key';
import { AuthenticateRegistrationAccountUseCase } from './authenticate-registration-account.use-case';
import { RegistrationError } from '../../domain/exceptions/registration-error';
import { OrganizationRegistrationEntity } from '../../domain/entities/organization-registration.entity';
import type { RegistrationTransaction } from '../ports/registration-transaction';
import type { ISubmitOrganizationRegistrationRequestUseCase } from '../../domain/use-cases/submit-organization-registration-request.use-case';
import type { SubmitOrganizationRegistrationCommand } from '../../domain/use-cases/organization-registration.commands';
import { REGISTRATION_LOGGER, type RegistrationLogger } from '../ports/registration-logger.port';

type Submission = Awaited<ReturnType<ISubmitOrganizationRegistrationRequestUseCase['execute']>>;

type SubmissionResults = {
  submitted: { kind: 'submitted'; submission: Submission };
  expired: { kind: 'expired' };
};

const submissionStrategies: {
  [Kind in keyof SubmissionResults]: (result: SubmissionResults[Kind]) => Submission;
} = {
  submitted: ({ submission }) => submission,
  expired: () => {
    throw new RegistrationError('REGISTRATION_EXPIRED');
  },
};

@Injectable()
export class SubmitOrganizationRegistrationRequestUseCase implements ISubmitOrganizationRegistrationRequestUseCase {
  constructor(
    @Inject(REGISTRATION_REPOSITORY) private readonly repository: OrganizationRegistrationRepository,
    @Inject(REGISTRATION_IDENTITY) private readonly identity: IRegistrationIdentityPort,
    private readonly authenticateAccount: AuthenticateRegistrationAccountUseCase,
    @Inject(REGISTRATION_CLOCK) private readonly clock: RegistrationClock,
    private readonly organizationDetailsMapper: OrganizationDetailsMapper,
    @Inject(REGISTRATION_MAC_KEYS) private readonly macKeys: RegistrationMacKeysDto,
    @Inject(REGISTRATION_LOGGER) private readonly logger: RegistrationLogger,
  ) {}

  async execute({ authorization, idempotencyKey, input }: SubmitOrganizationRegistrationCommand) {
    const accountId = await this.authenticateAccount.execute(authorization);
    const registrationKey = RegistrationIdempotencyKey.create(idempotencyKey ?? null);
    if (!registrationKey) {
      throw new InvalidRegistration(['Idempotency-Key']);
    }
    const normalizedIdempotencyKey = registrationKey.value;
    const details = this.parseSubmissionDetails(input);
    const result = await this.repository.transaction(async (transaction) => {
      const isAccountActive = await this.identity.lockAccountAndCheckIfActive(transaction, accountId);
      if (!isAccountActive) {
        throw new RegistrationError('UNAUTHORIZED');
      }
      const existingRegistration = await this.repository.findByKey(
        transaction,
        accountId,
        normalizedIdempotencyKey,
      );
      if (existingRegistration) {
        return this.replayExistingRequest(transaction, existingRegistration, details);
      }

      const version = this.macKeys.currentVersion;
      const registration = OrganizationRegistrationEntity.identify({
        accountId,
        idempotencyKey: normalizedIdempotencyKey,
        organizationId: randomUUID(),
        identifiedAt: await this.clock.now(transaction),
        organization: details,
        originalRequestMac: this.registrationMac(accountId, normalizedIdempotencyKey, details, version),
        originalRequestMacKeyVersion: version,
      });
      const insertedRegistration = await this.repository.insert(transaction, registration);
      if (insertedRegistration) {
        return {
          kind: 'submitted' as const,
          submission: { created: true, registration: insertedRegistration.publicDetails() },
        };
      }

      const conflictingRegistration = await this.repository.findByKey(
        transaction,
        accountId,
        normalizedIdempotencyKey,
      );
      if (!conflictingRegistration) throw new Error('Registration missing after insert conflict');

      return this.replayExistingRequest(transaction, conflictingRegistration, details);
    });

    const submission = this.resolveSubmission(result);
    if (submission.created) this.logger.info({ event: 'registration_submitted', message: 'Solicitação de cadastro recebida e pendente de conclusão.' });
    return submission;
  }

  private resolveSubmission<Kind extends keyof SubmissionResults>(
    result: SubmissionResults[Kind] & { kind: Kind },
  ): Submission {
    return submissionStrategies[result.kind](result);
  }

  private registrationMac(
    accountId: string,
    idempotencyKey: string,
    organization: OrganizationDetails,
    version: number,
  ) {
    const secret = this.macKeys.keys.get(version);
    if (!secret) throw new Error('Registration MAC key unavailable');
    return createHmac('sha256', secret)
      .update(JSON.stringify([accountId, idempotencyKey, organization, true]))
      .digest();
  }

  private parseSubmissionDetails(input: SubmitOrganizationRegistrationCommand['input']) {
    const result = this.organizationDetailsMapper.toDomain(input.organization);
    switch (result.kind) {
      case OrganizationDetailsResult.Invalid:
        throw new InvalidRegistration(result.fields);
      case OrganizationDetailsResult.Valid:
        return result.details;
      default: {
        const unhandled: never = result;
        return unhandled;
      }
    }
  }

  private async replayExistingRequest(
    transaction: RegistrationTransaction,
    registration: OrganizationRegistrationEntity,
    details: OrganizationDetails,
  ) {
    if (!registration.hasRetainedData()) return { kind: 'expired' } as const;

    const now = await this.clock.now(transaction);
    if (registration.isDueForExpirationAt(now)) {
      await this.repository.expire(transaction, registration);
      return { kind: 'expired' } as const;
    }

    const mac = this.registrationMac(
      registration.accountId,
      registration.idempotencyKey,
      details,
      registration.data.originalRequestMacKeyVersion,
    );
    if (!timingSafeEqual(mac, registration.data.originalRequestMac)) {
      throw new RegistrationError('IDEMPOTENCY_CONFLICT');
    }
    return {
      kind: 'submitted' as const,
      submission: { created: false, registration: registration.publicDetails() },
    };
  }
}
