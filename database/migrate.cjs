const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { Client } = require('pg');

async function migrate() {
  if (!process.env.DATABASE_URL) return;
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    await client.query('SELECT pg_advisory_lock(651112001)');
    const { rows: [row] } = await client.query(
      "SELECT to_regclass('public.organization_registrations') AS registrations",
    );
    if (row.registrations === null) {
      const sql = await readFile(join(__dirname, 'migrations/001_create_organization_registrations.sql'), 'utf8');
      await client.query(sql);
    }
    console.log('Organization registration schema ready.');
  } finally {
    await client.end();
  }
}

migrate().catch((error) => {
  console.error('Database migration failed.', error.code ?? error.name);
  process.exitCode = 1;
});
