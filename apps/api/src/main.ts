import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { parseEnv } from './config/env.js';
import { loadEnvFile } from './config/load-env-file.js';
import { configureApp } from './configure-app.js';

async function bootstrap(): Promise<void> {
  loadEnvFile();
  const env = parseEnv(process.env);

  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.register(env),
    // Nest declares its options as a class but documents passing a plain object.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
    { bufferLogs: true },
  );
  configureApp(app);
  await app.listen(env.API_PORT);
}

await bootstrap();
