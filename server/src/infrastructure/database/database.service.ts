import { Inject, Injectable, type OnApplicationShutdown, type OnModuleInit } from '@nestjs/common';
import mongoose from 'mongoose';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { connectDatabase, disconnectDatabase, ensureIndexes, RemoteDatabaseRefused } from './connection.js';

/** Readiness of the database: connected and every rule-enforcing index created. */
export interface DbReadiness {
  isReady(): boolean;
}
export const DB_READINESS = Symbol('DB_READINESS');

const RETRY_MS = 5000;
const LOG_EVERY_MS = 60_000;

/**
 * Connects in the background so the app listens at once (spec _root/0001). Until ready, calls get
 * the closed line and relay sockets close with 1013. A refused remote URI is never retried.
 */
@Injectable()
export class DatabaseService implements DbReadiness, OnModuleInit, OnApplicationShutdown {
  private indexesDone = false;
  private stopped = false;
  private timer: NodeJS.Timeout | null = null;
  private pending: Promise<void> | null = null;
  private lastFailureLog = 0;

  constructor(
    @Inject(ENV) private readonly env: Env,
    @InjectPinoLogger(DatabaseService.name) private readonly logger: PinoLogger,
  ) {}

  isReady(): boolean {
    return this.indexesDone && mongoose.connection.readyState === 1;
  }

  onModuleInit(): void {
    mongoose.connection.on('disconnected', () => {
      if (!this.stopped) this.logger.warn('database disconnected; the driver will reconnect');
    });
    mongoose.connection.on('reconnected', () => this.logger.info('database reconnected'));
    this.schedule(0);
  }

  private schedule(delay: number) {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.pending = this.attempt().finally(() => {
        this.pending = null;
      });
    }, delay);
  }

  private async attempt(): Promise<void> {
    if (this.stopped) return;
    try {
      if (mongoose.connection.readyState !== 1) await connectDatabase(this.env.MONGODB_URI, this.env.ALLOW_REMOTE_DATABASE === 'true');
      if (this.stopped) return;
      await ensureIndexes(); // the call lock and one-open-investigation rule are indexes: create them before taking calls
      this.indexesDone = true;
      this.logger.info('database connected, indexes ensured');
    } catch (err) {
      if (err instanceof RemoteDatabaseRefused) {
        this.logger.error(err.message);
        return; // never retried, never a fallback database
      }
      const now = Date.now();
      if (now - this.lastFailureLog >= LOG_EVERY_MS) {
        this.lastFailureLog = now;
        this.logger.error({ err }, mongoose.connection.readyState === 1 ? 'creating indexes failed; retrying' : 'database connection failed; retrying');
      }
      this.schedule(RETRY_MS);
    }
  }

  async onApplicationShutdown(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    await this.pending?.catch(() => undefined);
    await disconnectDatabase();
  }
}
