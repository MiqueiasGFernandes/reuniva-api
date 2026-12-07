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
import type { IExpireOverdueRegistrationRequestsUseCase } from '../../domain/use-cases/expire-overdue-registration-requests.use-case';

@Injectable()
export class ExpireOverdueRegistrationRequestsUseCase implements IExpireOverdueRegistrationRequestsUseCase {
  constructor(
    @Inject(REGISTRATION_REPOSITORY) private readonly repository: OrganizationRegistrationRepository,
    @Inject(REGISTRATION_IDENTITY) private readonly identity: IRegistrationIdentityPort,
    @Inject(REGISTRATION_CLOCK) private readonly clock: RegistrationClock,
  ) {}

  async execute() {
    let expiredCount = 0;
    let failedCount = 0;
    let maxDelayMs = 0;
    const cutoff = await this.clock.now();
    for await (const candidate of this.repository.due(cutoff)) {
      try {
        const expirationDelayMs = await this.repository.transaction(async transaction => {
          // Serialize expiration with account closure regardless of account activity.
          await this.identity.lockAccountAndCheckIfActive(transaction, candidate.accountId);
          const registration = await this.repository.findByKey(transaction, candidate.accountId, candidate.idempotencyKey);
          const now = await this.clock.now(transaction);
          if (!registration) return null;
          const expirationDelay = registration.expirationDelayAt(now);
          if (expirationDelay === null) return null;
          await this.repository.expire(transaction, registration);
          return expirationDelay;
        });
        if (expirationDelayMs === null) continue;
        expiredCount++;
        maxDelayMs = Math.max(maxDelayMs, expirationDelayMs);
      } catch {
        failedCount++;
      }
    }
    const nextExpiry = await this.repository.nextExpiry(cutoff);
    let nextDelayMs: number | null = null;
    if (nextExpiry) {
      const now = await this.clock.now();
      nextDelayMs = nextExpiry.getTime() - now.getTime();
    }
    return { count: expiredCount, failed: failedCount, maxDelayMs, ...(nextDelayMs !== null && { nextDelayMs }) };
  }
}
