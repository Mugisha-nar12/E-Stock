import { loadEnvFile } from '../src/config/load-env-file.js';

/** Returns the URL of the database that tests may freely change. */
export function getTestDatabaseUrl(): string {
  loadEnvFile();
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error('TEST_DATABASE_URL is not set. Copy .env.example to .env first.');
  }
  if (!new URL(url).pathname.endsWith('_test')) {
    throw new Error('The database in TEST_DATABASE_URL must have a name that ends in _test.');
  }
  return url;
}
