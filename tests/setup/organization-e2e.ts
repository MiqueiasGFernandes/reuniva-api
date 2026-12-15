import { EMAIL_GATEWAY, type IEmailGatewayPort } from '../../src/module/identity/application/ports/email-gateway.port';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { faker } from '@faker-js/faker';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';
import { REGISTRATION_CLOCK } from '@organizations/application/ports/registration-clock.port';
import { REGISTRATION_DESIGNATION } from '@organizations/application/ports/registration-designation.port';
import {
  REGISTRATION_IDENTITY,
  type IRegistrationIdentityPort,
} from '@organizations/application/ports/registration-identity.port';
import { REGISTRATION_MAC_KEYS } from '@organizations/application/dtos/registration-mac-keys.dto';
import { REGISTRATION_POOL } from '@organizations/infrastructure/registration-pool.token';
import { PgRegistrationTransaction } from '@organizations/infrastructure/pg-organization-registration.repository';
import { AppModule } from '../../src/app.module';
import { configureHttp } from '../../src/main';
import { AccountRecoveryDeliveryRunner } from '../../src/module/identity/infrastructure/account-recovery-delivery.runner';
import { MembershipInvitationRunner } from '../../src/module/organizations/infrastructure/membership-invitation.runner';

export async function startOrganizationE2e({ realIdentity = false, realDesignation = false, accountRecovery = false, organizationMemberships = false, recoveryWorker = false, membershipWorker = false, emailGateway }: { realIdentity?: boolean; realDesignation?: boolean; accountRecovery?: boolean; organizationMemberships?: boolean; recoveryWorker?: boolean; membershipWorker?: boolean; emailGateway?: IEmailGatewayPort } = {}) {
  faker.seed(1001);
  const address = execFileSync('docker', [
    'compose', '-f', 'docker-compose.yml', 'port', 'database', '5432',
  ], { encoding: 'utf8' }).trim();
  const connectionString = `postgresql://org001:org001-test@${address}/org001`;
  const schema = `registration_${randomUUID().replaceAll('-', '')}`;
  const admin = new Pool({ connectionString });
  const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
  const close = async () => {
    try {
      await app?.close();
    } finally {
      try {
        await pool.end();
        await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
      } finally {
        await admin.end();
      }
    }
  };
  let app: INestApplication | undefined;
  try {
    await admin.query(`CREATE SCHEMA ${schema}`);
    await pool.query(await readFile(
      'database/migrations/001_create_organization_registrations.sql', 'utf8',
    ));
    await pool.query(await readFile('database/migrations/002_create_identity.sql', 'utf8'));
    if (accountRecovery || organizationMemberships) {
      await pool.query(await readFile('database/migrations/003_create_organization_memberships.sql', 'utf8'));
    }
    if (organizationMemberships) {
      for (const migration of [
        '004_create_roster_access.sql',
        '005_create_first_administrators.sql',
        '006_roster_membership_end_audit.sql',
        '007_organization_membership_revocation_audit.sql',
      ]) {
        await pool.query(await readFile(`database/migrations/${migration}`, 'utf8'));
      }
    }
    await pool.query(await readFile('database/migrations/008_create_account_invitations.sql', 'utf8'));
    await pool.query(await readFile('database/migrations/009_stage_account_invitation_delivery.sql', 'utf8'));
    await pool.query(await readFile('database/migrations/010_account_confirmation_rate_limits.sql', 'utf8'));
    if (accountRecovery) {
      await pool.query(await readFile('database/migrations/011_create_identity_recovery_infrastructure.sql', 'utf8'));
      await pool.query(await readFile('database/migrations/012_remove_recovery_delivery_attempt_limit.sql', 'utf8'));
    }
    if (organizationMemberships) {
      await pool.query(await readFile('database/migrations/013_create_organization_membership_invitations.sql', 'utf8'));
    }
    const clock = { time: Date.parse('2026-12-04T12:00:00Z'), now() { return this.time; } };
    await pool.query('CREATE TABLE test_accounts (id text PRIMARY KEY, active boolean NOT NULL)');
    await pool.query("INSERT INTO test_accounts VALUES ('owner', true), ('other', true)");
    const controls = {
      allowDesignation: true,
      onDesignation: undefined as (() => Promise<void>) | undefined,
      beforeAccountLock: undefined as ((accountId: string) => void) | undefined,
    };
    const identity: IRegistrationIdentityPort = {
      async authenticate(authorization) {
        if (authorization === 'Bearer owner') return 'owner';
        if (authorization === 'Bearer other') return 'other';
        return null;
      },
      async lockAccountAndCheckIfActive(transaction, accountId) {
        controls.beforeAccountLock?.(accountId);
        if (!(transaction instanceof PgRegistrationTransaction)) throw new Error('Unknown transaction');
        const result = await transaction.client.query(
          'SELECT active FROM test_accounts WHERE id = $1 FOR UPDATE', [accountId],
        );
        return result.rows[0]?.active === true;
      },
    };
    await pool.query('CREATE TABLE test_designations (organization_id uuid PRIMARY KEY, account_id text NOT NULL)');
    const designation = {
      async hasDesignated(transaction: PgRegistrationTransaction, accountId: string, organizationId: string) {
        const result = await transaction.client.query(
          'SELECT 1 FROM test_designations WHERE organization_id = $1 AND account_id = $2',
          [organizationId, accountId],
        );
        return result.rowCount === 1;
      },
      async designate(transaction: PgRegistrationTransaction, accountId: string, organizationId: string) {
        if (!controls.allowDesignation) return false;
        await transaction.client.query(
          'INSERT INTO test_designations VALUES ($1, $2)', [organizationId, accountId],
        );
        await controls.onDesignation?.();
        return true;
      },
    };
    async function launch(runRecoveryWorker: boolean, runMembershipWorker = membershipWorker) {
      const testingModule = Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(REGISTRATION_POOL).useValue(pool)
        .overrideProvider(REGISTRATION_CLOCK).useValue(clock)
        .overrideProvider(REGISTRATION_MAC_KEYS).useValue({
          currentVersion: 1, keys: new Map([[1, Buffer.alloc(32, 1)]]),
        });
      if (!runRecoveryWorker) {
        testingModule.overrideProvider(AccountRecoveryDeliveryRunner).useValue({
          onApplicationBootstrap() {},
          onModuleDestroy() {},
        });
      }
      if (!runMembershipWorker) {
        testingModule.overrideProvider(MembershipInvitationRunner).useValue({
          onApplicationBootstrap() {},
          onModuleDestroy() {},
        });
      }
      if (emailGateway) testingModule.overrideProvider(EMAIL_GATEWAY).useValue(emailGateway);
      if (!realDesignation) testingModule.overrideProvider(REGISTRATION_DESIGNATION).useValue(designation);
      if (!realIdentity) testingModule.overrideProvider(REGISTRATION_IDENTITY).useValue(identity);
      const testing = await testingModule.compile();
      app = testing.createNestApplication();
      configureHttp(app);
      await app.listen(0, '127.0.0.1');
      return app;
    }
    const firstApp = await launch(recoveryWorker);
    return { app: firstApp, pool, clock, controls, url: await firstApp.getUrl(), close, async restart({ membershipWorker: runWorker = membershipWorker } = {}) {
      await app?.close();
      app = undefined;
      return launch(recoveryWorker, runWorker);
    }, async restartRecoveryWorker() {
      await app?.close();
      app = undefined;
      await launch(true);
    } };
  } catch (error) {
    await close();
    throw error;
  }
}
