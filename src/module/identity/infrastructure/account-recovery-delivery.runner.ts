import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import type { Pool } from 'pg';
import { EMAIL_GATEWAY, EmailDeliveryRejectedError, type IEmailGatewayPort } from '../application/ports/email-gateway.port';
import { ACCOUNT_RECOVERY_REPOSITORY, type IAccountRecoveryRepositoryPort } from '../application/ports/account-recovery.repository';
import { RECOVERY_TOKEN_PORT, type IRecoveryTokenPort } from '../application/ports/recovery-token.port';
import { REGISTRATION_POOL } from '../../organizations/infrastructure/registration-pool.token';

const POLL_INTERVAL_MS = 1_000;
const CLEANUP_INTERVAL_MS = 60_000;

@Injectable()
export class AccountRecoveryDeliveryRunner implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(AccountRecoveryDeliveryRunner.name);
  private timer?: ReturnType<typeof setTimeout>;
  private running?: Promise<void>;
  private stopping = false;
  private lastCleanup = 0;

  constructor(
    @Inject(REGISTRATION_POOL) private readonly pool: Pool | null,
    @Inject(ACCOUNT_RECOVERY_REPOSITORY) private readonly recovery: IAccountRecoveryRepositoryPort,
    @Inject(RECOVERY_TOKEN_PORT) private readonly tokens: IRecoveryTokenPort,
    @Inject(EMAIL_GATEWAY) private readonly emailGateway: IEmailGatewayPort,
  ) {}

  onApplicationBootstrap(): void {
    if (this.pool) this.schedule(POLL_INTERVAL_MS);
  }

  async onModuleDestroy(): Promise<void> {
    this.stopping = true;
    clearTimeout(this.timer);
    await this.running;
  }

  private schedule(delay: number): void {
    this.timer = setTimeout(() => { void this.run(); }, delay);
    this.timer.unref();
  }

  private run(): Promise<void> {
    if (this.running) return this.running;
    this.running = this.process().finally(() => {
      this.running = undefined;
      if (!this.stopping) this.schedule(POLL_INTERVAL_MS);
    });
    return this.running;
  }

  private async process(): Promise<void> {
    try {
      for (const job of await this.recovery.claimDeliveryJobs()) await this.deliver(job);
      if (Date.now() - this.lastCleanup >= CLEANUP_INTERVAL_MS) {
        await this.recovery.cleanup();
        this.lastCleanup = Date.now();
      }
    } catch {
      this.logger.error({ event: 'account_recovery_worker_failed', message: 'Falha no processamento de recuperação de acesso.' });
    }
  }

  private async deliver(job: Awaited<ReturnType<IAccountRecoveryRepositoryPort['claimDeliveryJobs']>>[number]): Promise<void> {
    try {
      if (!job.accountId) {
        await this.recovery.prepareDelivery(job.id, job.attempts, null);
        return;
      }
      if (job.keyVersion == null) throw new EmailDeliveryRejectedError('Configuração de recuperação indisponível.');
      const link = this.recoveryLink();
      const token = this.tokens.derive(job.id, job.keyVersion);
      const to = await this.recovery.prepareDelivery(job.id, job.attempts, token);
      if (!to) return;
      link.hash = token;
      await this.emailGateway.send({
        to,
        subject: 'Redefinir senha no Reuniva',
        text: `Use este link para redefinir sua senha. Ele é válido por 30 minutos.\n\n${link.href}\n\nSe você não solicitou a recuperação, ignore esta mensagem.`,
      }, `identity-recovery/${job.id}`);
      await this.recovery.markDelivered(job.id, job.attempts);
    } catch (error) {
      if (error instanceof EmailDeliveryRejectedError) {
        await this.recovery.failDelivery(job.id, job.attempts);
      } else {
        await this.recovery.retryDelivery(job.id, job.attempts);
      }
      this.logger.warn({ event: 'account_recovery_delivery_failed', message: 'Falha no envio das instruções de recuperação.' });
    }
  }

  private recoveryLink(): URL {
    const publicUrl = process.env.IDENTITY_RECOVERY_PUBLIC_URL;
    if (!publicUrl) throw new EmailDeliveryRejectedError('Configuração de recuperação indisponível.');
    const link = new URL('/api/v1/identity/recovery-requests/completions', publicUrl);
    if ((link.protocol !== 'https:' && !(link.protocol === 'http:' && link.hostname === '127.0.0.1'))
      || link.username || link.password) {
      throw new EmailDeliveryRejectedError('Configuração de recuperação inválida.');
    }
    return link;
  }
}
