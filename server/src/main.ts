import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { WsAdapter } from '@nestjs/platform-ws';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { ENV, ENV_REPORT } from './config/config.module.js';
import { loadEnv, reportHasProblems, type Env, type LoadedConfig } from './config/env.js';
import { trustProxyHops } from './infrastructure/http/client-ip.js';
import { configureHttp } from './infrastructure/http/configure-http.js';
import { crashLogger } from './infrastructure/logging/scrub.js';
import { VOICE_PATHS } from './modules/voice/voice-paths.js';

async function bootstrap() {
  let app: NestFastifyApplication | undefined;
  try {
    // Fastify's own logger is off: nestjs-pino is the only logger.
    // X-Forwarded-For is believed only across TRUST_PROXY_HOPS proxies, so a caller can't name its own address.
    const adapter = new FastifyAdapter({ logger: false, forceCloseConnections: true, trustProxy: trustProxyHops(loadEnv().env.TRUST_PROXY_HOPS) });
    // Twilio webhooks are application/x-www-form-urlencoded: Nest 12's Fastify adapter parses
    // those itself, so @fastify/formbody is not registered (it would clash with that parser).
    app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter, { bufferLogs: true, abortOnError: false });
    const logger = app.get(Logger);
    app.useLogger(logger);
    app.useWebSocketAdapter(new WsAdapter(app));
    app.enableShutdownHooks();

    // One structured line: states only, never values. Warn when anything needs a look.
    const config = app.get<LoadedConfig>(ENV_REPORT);
    const line = { config: config.report, issues: config.issues, warnings: config.warnings };
    if (reportHasProblems(config)) logger.warn(line, 'config');
    else logger.log(line, 'config');

    const env = app.get<Env>(ENV);
    await configureHttp(app, env);
    await app.listen(env.PORT, env.HOST);
    if (env.PUBLIC_HOST) {
      logger.log(`Twilio voice webhook: https://${env.PUBLIC_HOST}${VOICE_PATHS.incoming}`);
      logger.log(`Twilio status callback: https://${env.PUBLIC_HOST}${VOICE_PATHS.status}`);
    } else {
      logger.warn('PUBLIC_HOST not set: Twilio webhooks will be refused');
    }
  } catch (error) {
    app?.flushLogs();
    crashLogger().fatal({ err: error }, 'server failed to start');
    process.exit(1);
  }
}

void bootstrap();
