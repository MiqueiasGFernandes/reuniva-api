import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import type { Pool } from 'pg';
import { REGISTRATION_POOL } from '../../organizations/infrastructure/registration-pool.token';
import { PgAccountInvitationRepository } from './pg-account-invitation.repository';

@Injectable()
export class AccountInvitationRetentionScheduler implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(AccountInvitationRetentionScheduler.name);
  private timer?: ReturnType<typeof setInterval>;
  private running?: Promise<void>;

  constructor(
    @Inject(REGISTRATION_POOL) private readonly pool: Pool | null,
    private readonly invitations: PgAccountInvitationRepository,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!this.pool) return;
    await this.sweep();
    this.timer = setInterval(() => { void this.sweep(); }, 60_000);
    this.timer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    clearInterval(this.timer);
    await this.running;
  }

  private async sweep(): Promise<void> {
    if (this.running) return;
    this.running = this.invitations.deletePastRetention().catch(() => {
      this.logger.error({ event: 'account_invitation_retention_failed', message: 'Falha na exclusão de convites.' });
    });
    try {
      await this.running;
    } finally {
      this.running = undefined;
    }
  }
}
