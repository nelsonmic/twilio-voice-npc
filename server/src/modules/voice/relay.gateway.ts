import { Inject, type BeforeApplicationShutdown } from '@nestjs/common';
import { WebSocketGateway, type OnGatewayConnection } from '@nestjs/websockets';
import type { IncomingMessage } from 'node:http';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import WebSocket from 'ws';
import { ENV } from '../../config/config.module.js';
import { missingOf, type Env } from '../../config/env.js';
import { DB_READINESS, type DbReadiness } from '../../infrastructure/database/database.service.js';
import { firstHeader, isValidTwilioRequest, publicUrl } from '../../infrastructure/twilio/signature.js';
import { TURN_HANDLER, type TurnHandler } from '../orchestration/turn.js';
import { handleRelaySession } from './relay-socket.js';
import type { VoiceStore } from './store.js';
import { VOICE_PATHS } from './voice-paths.js';
import { VOICE_STORE } from './voice.tokens.js';

/** Messages Twilio may send before the session check finishes; more than this closes the socket. */
export const MAX_EARLY_MESSAGES = 50;

/**
 * Conversation Relay WebSocket. Authorised by Twilio's signature on the upgrade plus the
 * one time session token in the query. Never logs request.url: its query holds the token.
 */
@WebSocketGateway({ path: VOICE_PATHS.relay })
export class RelayGateway implements OnGatewayConnection, BeforeApplicationShutdown {
  private readonly clients = new Set<WebSocket>();

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(VOICE_STORE) private readonly store: VoiceStore,
    @Inject(DB_READINESS) private readonly db: DbReadiness,
    @Inject(TURN_HANDLER) private readonly handler: TurnHandler,
    @InjectPinoLogger(RelayGateway.name) private readonly logger: PinoLogger,
  ) {}

  async handleConnection(client: WebSocket, request: IncomingMessage): Promise<void> {
    const log = this.logger.logger;
    const url = request.url ?? '';
    const path = url.split('?')[0];

    // 1. Before any await: an error listener (an unhandled ws 'error' throws), and a capped buffer,
    // because Twilio sends `setup` (often a prompt too) the moment the socket opens.
    this.clients.add(client);
    client.on('error', (err) => log.warn({ err, path }, 'relay socket error'));
    const early: (Buffer | string)[] = [];
    const buffer = (data: Buffer | string) => {
      if (early.length >= MAX_EARLY_MESSAGES) {
        client.off('message', buffer);
        early.length = 0;
        log.warn({ path }, 'rejected relay connection: too many messages');
        client.close(1008, 'too many messages');
        return;
      }
      early.push(data);
    };
    client.on('message', buffer);
    client.on('close', () => {
      this.clients.delete(client);
      client.off('message', buffer);
      early.length = 0;
    });

    // 1b. Fail closed while a setting is missing or the database is not ready: 1013, try again later.
    const missing = missingOf(this.env, ['TWILIO_AUTH_TOKEN', 'PUBLIC_HOST'] as const);
    if (missing.length || !this.db.isReady()) {
      if (missing.length) log.error({ missing, path }, 'config missing, relay refused');
      else log.warn({ path }, 'database not ready, relay refused');
      client.close(1013, 'not ready');
      return;
    }

    try {
      // 2. Twilio's signature over the public wss URL (path and query).
      const ok = isValidTwilioRequest({
        authToken: this.env.TWILIO_AUTH_TOKEN,
        signature: firstHeader(request.headers['x-twilio-signature']),
        url: publicUrl(this.env.PUBLIC_HOST!, url, 'wss'),
        params: {},
      });
      if (!ok) {
        log.warn({ path }, 'rejected relay connection: invalid signature');
        client.close(1008, 'invalid signature');
        return;
      }

      // 3. The one time session token.
      const token = new URL(url, 'ws://relay.invalid').searchParams.get('token');
      const session = token ? await this.store.findRelaySession(token) : null;
      if (client.readyState !== WebSocket.OPEN) return; // closed while we waited (buffer cap, caller hung up)
      if (!session) {
        log.warn({ path }, 'rejected relay connection: unknown or expired token');
        client.close(1008, 'unknown session');
        return;
      }

      // 4. Hand over to the session, then replay what arrived early, in order.
      client.off('message', buffer);
      handleRelaySession(client, session, {
        store: this.store,
        handler: this.handler,
        log,
        switchMode: this.env.RELAY_SWITCH_MODE,
        callLimitMs: this.env.LIMIT_CALL_MINUTES * 60_000,
      });
      for (const data of early.splice(0)) client.emit('message', data, false);
    } catch (err) {
      // Nest does not catch a rejection from handleConnection; one store failure must not end the process.
      log.error({ err, path }, 'relay connection check failed');
      if (client.readyState === WebSocket.OPEN) client.close(1011, 'server error');
    }
  }

  /** Runs before the database disconnects: no live call keeps app.close() waiting. */
  beforeApplicationShutdown(): void {
    for (const client of this.clients) client.close(1001, 'server shutting down');
  }
}
