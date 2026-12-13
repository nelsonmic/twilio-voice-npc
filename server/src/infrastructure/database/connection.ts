import mongoose from 'mongoose';
import { MODELS } from './models.js';

/** Thrown when the URI is not local and ALLOW_REMOTE_DATABASE is not true. Never retried. */
export class RemoteDatabaseRefused extends Error {
  constructor() {
    super('MONGODB_URI is not a local address. Set ALLOW_REMOTE_DATABASE=true only on a deployed server.');
    this.name = 'RemoteDatabaseRefused';
  }
}

export function isLocalUri(uri: string): boolean {
  const host = uri.replace(/^mongodb(\+srv)?:\/\//, '').split(/[/?]/)[0].split('@').pop() ?? '';
  return !uri.startsWith('mongodb+srv://') && host.split(',').every((h) => /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(h));
}

/**
 * Connects to MongoDB. Local development must never point at a hosted database by accident
 * (CLAUDE.md), so anything other than localhost needs ALLOW_REMOTE_DATABASE=true.
 */
export async function connectDatabase(uri: string, allowRemote: boolean): Promise<typeof mongoose> {
  if (!allowRemote && !isLocalUri(uri)) throw new RemoteDatabaseRefused();
  mongoose.set('strictQuery', true);
  // A query while disconnected fails at once instead of waiting: callers check readiness first.
  mongoose.set('bufferCommands', false);
  return mongoose.connect(uri, { autoIndex: false, serverSelectionTimeoutMS: 5000 });
}

/**
 * Creates every index at startup. The one-open-investigation rule and the active-call lock
 * are unique indexes, so they must exist before the first call is handled.
 * createIndexes only adds missing indexes; it never drops one.
 */
export async function ensureIndexes(): Promise<void> {
  for (const model of MODELS) await model.createIndexes();
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

/** MongoDB duplicate key error, optionally for one named index. */
export function isDuplicateKey(error: unknown, indexName?: string): boolean {
  const e = error as { code?: number; message?: string };
  return e?.code === 11000 && (indexName === undefined || (e.message ?? '').includes(`index: ${indexName} `));
}
