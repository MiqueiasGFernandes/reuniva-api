import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import type { Pool } from 'pg';
import { REGISTRATION_POOL } from './registration-pool.token';
import { ExpireOverdueRegistrationRequestsUseCase } from '../application/use-cases/expire-overdue-registration-requests.use-case';

@Injectable()
export class RegistrationExpirationRunner implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(RegistrationExpirationRunner.name);
  private readonly reconciliationIntervalMs = 30_000;
  private timer?: ReturnType<typeof setTimeout>;
  private stopping = false;
  private running?: Promise<void>;

  constructor(
    @Inject(ExpireOverdueRegistrationRequestsUseCase) private readonly expireDue: ExpireOverdueRegistrationRequestsUseCase,
    @Inject(REGISTRATION_POOL) private readonly pool: Pool | null,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!this.pool) return;
    await this.run();
  }

  async onModuleDestroy(): Promise<void> {
    this.stopping = true;
    clearTimeout(this.timer);
    await this.running;
  }

  private run(): Promise<void> {
    this.running = this.reconcile();
    return this.running;
  }

  private async reconcile(): Promise<void> {
    let delay = this.reconciliationIntervalMs;
    try {
      const { count, failed, maxDelayMs, nextDelayMs } = await this.expireDue.execute();
      if (count) this.logger.log({ event: 'registration_expiration', message: 'Solicitações vencidas foram expiradas.', count, maxDelayMs });
      if (failed) this.logger.error({ event: 'registration_expiration_failed', message: 'Não foi possível expirar algumas solicitações.', count: failed });
      if (nextDelayMs != null) delay = Math.max(1, Math.min(delay, nextDelayMs));
    } catch {
      this.logger.error({ event: 'registration_expiration_failed', message: 'Falha na verificação de solicitações vencidas.' });
    }
    if (this.stopping) return;
    this.timer = setTimeout(() => { void this.run(); }, delay);
    this.timer.unref();
  }
}
