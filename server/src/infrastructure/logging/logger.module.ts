import { Module, type DynamicModule } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import pretty from 'pino-pretty';
import type { IncomingMessage } from 'node:http';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { redactPaths, registerSecrets, scrubbingStream } from './scrub.js';

/** Probes that would flood the log. */
const QUIET_PATHS = new Set(['/health', '/ready']);

/** Optional log destination; tests provide a capture stream. Absent means stdout. */
export const LOG_DESTINATION = Symbol('LOG_DESTINATION');

/**
 * nestjs-pino collects every @InjectPinoLogger context when forRootAsync runs, so this is a
 * forRoot() that AppModule (and the test app) call after every module file has loaded.
 */
@Module({})
export class AppLoggerModule {
  static forRoot(options: { destination?: NodeJS.WritableStream } = {}): DynamicModule {
    return {
      module: AppLoggerModule,
      imports: [
    LoggerModule.forRootAsync({
      providers: options.destination ? [{ provide: LOG_DESTINATION, useValue: options.destination }] : [],
      inject: [ENV, { token: LOG_DESTINATION, optional: true }],
      useFactory: (env: Env, destination?: NodeJS.WritableStream) => {
        registerSecrets(env);
        const target = destination ?? (env.NODE_ENV === 'development' ? pretty({ colorize: true }) : process.stdout);
        return {
          pinoHttp: [
            {
              level: env.NODE_ENV === 'test' && !destination ? 'silent' : env.LOG_LEVEL,
              // Twilio form bodies carry phone numbers: bodies, signatures and secrets are never logged.
              redact: redactPaths,
              serializers: {
                // The relay URL carries the session token in its query string: log the path only.
                req: (req: { method: string; url: string }) => ({ method: req.method, url: req.url.split('?')[0] }),
              },
              // Health checks would flood the log. Under Fastify's middleware layer req.url is the path
              // relative to the mount, so match on originalUrl, which is what the log line shows.
              autoLogging: {
                ignore: (req: IncomingMessage & { originalUrl?: string }) => QUIET_PATHS.has((req.originalUrl ?? req.url ?? '').split('?')[0]),
              },
            },
            scrubbingStream(target),
          ],
        };
      },
    }),
      ],
    };
  }
}
