import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const ENV_FILE = resolve(import.meta.dirname, '../../../../.env');

/**
 * Loads the repository's .env file for local development.
 * Variables that are already set win, so servers and CI are configured by their environment.
 */
export function loadEnvFile(): void {
  if (existsSync(ENV_FILE)) {
    process.loadEnvFile(ENV_FILE);
  }
}
