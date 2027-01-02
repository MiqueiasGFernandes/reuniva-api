import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { PgMemberImportPreviewRepository } from './pg-member-import-preview.repository';

@Injectable()
export class MemberImportRetentionRunner implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(MemberImportRetentionRunner.name);
  private timer?: ReturnType<typeof setInterval>;
  private running?: Promise<void>;

  constructor(private readonly previews: PgMemberImportPreviewRepository) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => this.sweep(), 60_000);
    this.timer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    clearInterval(this.timer);
    await this.running;
  }

  private sweep(): void {
    if (this.running) return;
    this.running = this.previews.deleteExpired().catch(() => {
      this.logger.error({ event: 'member_import_retention_failed', message: 'Falha ao excluir prévias expiradas.' });
    }).finally(() => { this.running = undefined; });
  }
}
