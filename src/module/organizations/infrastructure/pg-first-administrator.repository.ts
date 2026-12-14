import { Inject, Injectable } from '@nestjs/common';
import {
  IDENTIFIER_PORT,
  type IIdentifierPort,
} from '../../identity/application/ports/identifier.port';
import type { IFirstAdministratorRepository } from '../domain/repositories/first-administrator.repository';
import type { IRegistrationDesignationPort } from '../application/ports/registration-designation.port';
import type { RegistrationTransaction } from '../domain/repositories/registration-transaction';
import {
  REGISTRATION_CLOCK,
  type IClockPort,
} from '../application/ports/registration-clock.port';
import {
  FirstAdministratorAction,
  type FirstAdministratorAudit,
} from '../domain/use-cases/view-first-administrator-audit.use-case';
import { PgTransaction } from './pg-transaction';

@Injectable()
export class PgFirstAdministratorRepository implements IFirstAdministratorRepository, IRegistrationDesignationPort {
  constructor(
    @Inject(IDENTIFIER_PORT) private readonly identifiers: IIdentifierPort,
    @Inject(REGISTRATION_CLOCK) private readonly clock: IClockPort,
  ) {}

  async find(transaction: RegistrationTransaction, organizationId: string): Promise<FirstAdministratorAudit | null> {
    const result = await PgTransaction.clientFor(transaction).query<Omit<FirstAdministratorAudit, 'occurredAt'> & { occurredAt: Date }>(
      `SELECT organization_id AS "organizationId", actor_account_id AS "actorAccountId",
       target_account_id AS "targetAccountId", action, occurred_at AS "occurredAt"
       FROM organization_first_administrators WHERE organization_id = $1`, [organizationId],
    );
    const event = result.rows[0];
    return event ? { ...event, occurredAt: event.occurredAt.getTime() } : null;
  }

  async hasDesignated(transaction: RegistrationTransaction, accountId: string, organizationId: string): Promise<boolean> {
    const event = await this.find(transaction, organizationId);
    return event !== null && event.actorAccountId === accountId && event.targetAccountId === accountId;
  }

  async designate(transaction: RegistrationTransaction, accountId: string, organizationId: string): Promise<boolean> {
    const existing = await this.find(transaction, organizationId);
    if (existing !== null) return false;
    const client = PgTransaction.clientFor(transaction);
    const membershipId = this.identifiers.generate<string>();
    const now = await this.clock.now(transaction);
    const membership = await client.query(
      `INSERT INTO organization_memberships (id, organization_id, account_id, is_administrator, started_at)
       VALUES ($1, $2, $3, true, $4) ON CONFLICT DO NOTHING RETURNING id`,
      [membershipId, organizationId, accountId, new Date(now)],
    );
    if (membership.rowCount !== 1) return false;
    await client.query(
      `INSERT INTO organization_first_administrators
       (organization_id, actor_account_id, target_account_id, membership_id, action, occurred_at)
       VALUES ($1, $2, $2, $3, $4, $5)`,
      [organizationId, accountId, membershipId, FirstAdministratorAction.Designated, new Date(now)],
    );
    return true;
  }
}
