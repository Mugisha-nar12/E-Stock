import { defineConfig } from 'prisma/config';
import { loadEnvFile } from './src/config/load-env-file.js';

loadEnvFile();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Generating the client needs no database, so a missing URL is only an error for migrations.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
