import { readdir, readFile } from 'node:fs/promises';
import type { Pool } from 'pg';

export async function applyMigrations(pool: Pool, after = 0, through = Infinity) {
  const directory = 'database/migrations';
  const files = (await readdir(directory)).filter(name => /^\d+_.+\.sql$/.test(name))
    .sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  for (const file of files) {
    const version = parseInt(file, 10);
    if (version > after && version <= through) {
      await pool.query(await readFile(`${directory}/${file}`, 'utf8'));
    }
  }
}
