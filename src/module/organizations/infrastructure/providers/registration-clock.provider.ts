import type { Pool } from 'pg';
import {
  REGISTRATION_CLOCK,
  type RegistrationClock,
} from '../../application/ports/registration-clock.port';
import { PgRegistrationTransaction } from '../pg-organization-registration.repository';
import { REGISTRATION_POOL } from '../registration-pool.token';

export const registrationClockProvider = {
  provide: REGISTRATION_CLOCK,
  inject: [REGISTRATION_POOL],
  useFactory: (pool: Pool | null): RegistrationClock => ({
    async now(transaction) {
      const connection = transaction ? PgRegistrationTransaction.clientFor(transaction) : pool;
      if (!connection) throw new Error('Registration database unavailable');
      const result = await connection.query<{ now: Date }>('SELECT clock_timestamp() AS now');
      return result.rows[0].now;
    },
  }),
};
