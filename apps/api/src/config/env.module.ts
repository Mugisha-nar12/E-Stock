import { Module, type DynamicModule } from '@nestjs/common';
import type { Env } from './env.js';

/** Injection token for the validated settings: `@Inject(ENV) env: Env`. */
export const ENV = Symbol('ENV');

@Module({})
export class EnvModule {
  static register(env: Env): DynamicModule {
    return {
      module: EnvModule,
      global: true,
      providers: [{ provide: ENV, useValue: env }],
      exports: [ENV],
    };
  }
}
