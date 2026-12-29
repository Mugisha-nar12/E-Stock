import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import pg from 'pg';
import { getTestDatabaseUrl } from './test-database.js';

async function createDatabaseIfMissing(databaseUrl: string): Promise<void> {
  const adminUrl = new URL(databaseUrl);
  const databaseName = adminUrl.pathname.slice(1);
  adminUrl.pathname = '/postgres';

  const client = new pg.Client({ connectionString: adminUrl.href });
  await client.connect();
  try {
    const existing = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      databaseName,
    ]);
    if (existing.rowCount === 0) {
      await client.query(`CREATE DATABASE ${client.escapeIdentifier(databaseName)}`);
    }
  } finally {
    await client.end();
  }
}

export default async function globalSetup(): Promise<void> {
  const databaseUrl = getTestDatabaseUrl();
  await createDatabaseIfMissing(databaseUrl);
  execSync('pnpm db:migrate', {
    cwd: resolve(import.meta.dirname, '..'),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}
