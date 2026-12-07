import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Pool } from 'pg';
import { REGISTRATION_POOL } from '@organizations/infrastructure/registration-pool.token';
import { faker } from '@faker-js/faker';
import { OrganizationsModule } from '@organizations/organizations.module';

it('loads Faker and resolves the organizations module', () => {
  faker.seed(1);
  const id = faker.string.uuid();
  faker.seed(1);
  expect(faker.string.uuid()).toBe(id);
  expect(OrganizationsModule).toBeDefined();
});


it('handles pool errors without logging connection details', async () => {
  const previousUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://test@localhost/test';
  const log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
  try {
    const module = await Test.createTestingModule({ imports: [OrganizationsModule] }).compile();
    const pool = module.get<Pool>(REGISTRATION_POOL);
    try {
      pool.emit('error', new Error('Synthetic connection details'));
      expect(log).toHaveBeenCalledWith({ event: 'registration_database_idle_connection_failed', message: 'Falha em conexão ociosa com o banco de dados.' });
    } finally {
      await module.close();
      await pool.end();
    }
  } finally {
    log.mockRestore();
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  }
});
