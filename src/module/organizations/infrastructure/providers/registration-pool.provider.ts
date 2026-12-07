import { Logger } from '@nestjs/common';
import { Pool } from 'pg';
import { REGISTRATION_POOL } from '../registration-pool.token';

export const registrationPoolProvider = {
  provide: REGISTRATION_POOL,
  useFactory: (): Pool | null => {
    if (!process.env.DATABASE_URL) return null;
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, allowExitOnIdle: true });
    const logger = new Logger('OrganizationsModule');
    pool.on('error', () => logger.error({ event: 'registration_database_idle_connection_failed', message: 'Falha em conexão ociosa com o banco de dados.' }));
    return pool;
  },
};
