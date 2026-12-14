import { NestFactory } from '@nestjs/core';
import type { Pool } from 'pg';
import { OrganizationsModule } from '../organizations/organizations.module';
import { REGISTRATION_POOL } from '../organizations/infrastructure/registration-pool.token';
import { IssueAccountInvitationUseCase } from './application/use-cases/issue-account-invitation.use-case';
import { loadLocalEnvironment } from '../../infrastructure/load-local-environment';

async function main(): Promise<void> {
  loadLocalEnvironment();
  const email = process.env.IDENTITY_INVITATION_TO;
  const publicUrl = process.env.IDENTITY_INVITATION_PUBLIC_URL;
  if (!email || !publicUrl || !process.env.DATABASE_URL ||
      !process.env.RESEND_API_KEY || !process.env.IDENTITY_INVITATION_FROM) {
    throw new Error('Configuração de emissão incompleta.');
  }

  const app = await NestFactory.createApplicationContext(OrganizationsModule, {
    logger: ['warn', 'error'],
    abortOnError: false,
  });
  const pool = app.get<Pool>(REGISTRATION_POOL);
  try {
    await app.get(IssueAccountInvitationUseCase).execute(email, publicUrl);
    process.stdout.write('Convite encaminhado ao provedor de e-mail.\n');
  } finally {
    try {
      await app.close();
    } finally {
      await pool.end();
    }
  }
}

if (require.main === module) {
  void main().catch(() => {
    process.stderr.write('Falha na emissão. Confira a configuração e tente emitir um novo convite.\n');
    process.exitCode = 1;
  });
}
