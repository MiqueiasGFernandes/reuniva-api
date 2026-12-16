import { Inject, Injectable, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { APPLICATION_LOGGER, type IApplicationLoggerPort } from '../../../application/ports/logger.port';
import { EMAIL_GATEWAY, EmailDeliveryRejectedError, type IEmailGatewayPort } from '../../identity/application/ports/email-gateway.port';
import { MEMBERSHIP_INVITATION_SECRET, type IMembershipInvitationSecretPort } from '../application/ports/membership-invitation-secret.port';
import { MEMBERSHIP_INVITATIONS, type IMembershipInvitationsPort } from '../application/ports/membership-invitations.port';
import { REGISTRATION_CLOCK, type IClockPort } from '../application/ports/registration-clock.port';

const deliveriesPerRun = 20;

@Injectable()
export class MembershipInvitationRunner implements OnApplicationBootstrap, OnModuleDestroy {
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> | undefined;

  constructor(
    @Inject(MEMBERSHIP_INVITATIONS) private readonly invitations: IMembershipInvitationsPort,
    @Inject(MEMBERSHIP_INVITATION_SECRET) private readonly secrets: IMembershipInvitationSecretPort,
    @Inject(EMAIL_GATEWAY) private readonly emailGateway: IEmailGatewayPort,
    @Inject(REGISTRATION_CLOCK) private readonly clock: IClockPort,
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
  ) {}

  onApplicationBootstrap(): void {
    void this.run();
    this.timer = setInterval(() => void this.run(), 30_000);
    this.timer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.running;
  }

  private async run(): Promise<void> {
    if (this.running) return;
    this.running = this.process();
    try {
      await this.running;
    } finally {
      this.running = undefined;
    }
  }

  private async process(): Promise<void> {
    try {
      for (let processed = 0; processed < deliveriesPerRun; processed++) {
        const [delivery] = await this.invitations.claimPending(await this.clock.now());
        if (!delivery) break;
        try {
          const message = JSON.parse(this.secrets.reveal(delivery.encryptedMessage, delivery.keyVersion)) as Parameters<IEmailGatewayPort['send']>[0];
          if (message.to !== delivery.email) throw new Error('Invitation delivery recipient mismatch');
          await this.emailGateway.send(message, delivery.idempotencyKey);
          await this.invitations.activate(delivery.id, await this.clock.now());
        } catch (error) {
          if (error instanceof EmailDeliveryRejectedError) await this.invitations.fail(delivery.id, await this.clock.now());
          this.logger.warn({ context: MembershipInvitationRunner.name, event: 'membership_invitation_delivery_retry', message: 'A entrega pendente de convite organizacional será retomada ou encerrada conforme o prazo do provedor.' });
        }
      }
      await this.invitations.cleanRetention(await this.clock.now());
    } catch {
      this.logger.warn({ context: MembershipInvitationRunner.name, event: 'membership_invitation_runner_failed', message: 'Não foi possível processar as entregas pendentes de convites organizacionais.' });
    }
  }
}
