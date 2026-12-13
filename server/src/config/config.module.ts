import { Global, Module } from '@nestjs/common';
import { loadEnv, type LoadedConfig } from './env.js';

/** The one loadEnv() result. Tests override this token instead of the environment. */
export const LOADED_CONFIG = Symbol('LOADED_CONFIG');
/** The frozen, typed env. */
export const ENV = Symbol('ENV');
/** The startup report: states only, never values. */
export const ENV_REPORT = Symbol('ENV_REPORT');

@Global()
@Module({
  providers: [
    { provide: LOADED_CONFIG, useFactory: () => loadEnv() },
    { provide: ENV, inject: [LOADED_CONFIG], useFactory: (config: LoadedConfig) => config.env },
    { provide: ENV_REPORT, inject: [LOADED_CONFIG], useFactory: (config: LoadedConfig) => config },
  ],
  exports: [ENV, ENV_REPORT],
})
export class ConfigModule {}
