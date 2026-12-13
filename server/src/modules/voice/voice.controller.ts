import { Body, Controller, Header, HttpCode, Inject, Post, ServiceUnavailableException } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { CLOCK, type Clock } from '../../infrastructure/clock.js';
import { DB_READINESS, type DbReadiness } from '../../infrastructure/database/database.service.js';
import { SMS_SENDER, type SmsSender } from '../../infrastructure/sms/sms.port.js';
import { publicUrl } from '../../infrastructure/twilio/signature.js';
import { CLOSED_LINE, TwilioWebhook } from '../../infrastructure/twilio/twilio-webhook.js';
import { conversationRelayTwiml, hangupTwiml, sayAndHangupTwiml } from '../../infrastructure/twilio/twiml.js';
import { CASE_STORE, type CaseStore } from '../case/case.store.js';
import { STORY_CATALOG, type StoryCatalog } from '../game/game.store.js';
import { openingLine } from '../game/opening.js';
import { refuseCall, REFUSAL_LINES } from '../limits/call-guard.js';
import { RATE_LIMITER, USAGE_LEDGER, type RateLimiter, type UsageLedger } from '../limits/usage.js';
import { normalizePhone } from '../players/phone.js';
import type { CharacterRef, VoiceStore } from './store.js';
import { VOICE_PATHS } from './voice-paths.js';
import { VOICE_STORE } from './voice.tokens.js';

const TERMINAL_CALL_STATUSES = new Set(['completed', 'busy', 'failed', 'no-answer', 'canceled']);

type TwilioBody = Record<string, string>;

@Controller()
@TwilioWebhook()
export class VoiceController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(VOICE_STORE) private readonly store: VoiceStore,
    @Inject(STORY_CATALOG) private readonly catalog: StoryCatalog,
    @Inject(CASE_STORE) private readonly cases: CaseStore,
    @Inject(USAGE_LEDGER) private readonly usage: UsageLedger,
    @Inject(RATE_LIMITER) private readonly limiter: RateLimiter,
    @Inject(SMS_SENDER) private readonly sms: SmsSender,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(DB_READINESS) private readonly db: DbReadiness,
    @InjectPinoLogger(VoiceController.name) private readonly logger: PinoLogger,
  ) {}

  private relayTwiml(character: CharacterRef, relayToken: string, welcomeGreeting?: string) {
    return conversationRelayTwiml({
      relayUrl: publicUrl(this.env.PUBLIC_HOST!, `${VOICE_PATHS.relay}?token=${encodeURIComponent(relayToken)}`, 'wss'),
      actionUrl: publicUrl(this.env.PUBLIC_HOST!, VOICE_PATHS.connectAction),
      voice: character.voice,
      interruptible: this.env.RELAY_INTERRUPTIBLE,
      transcriptionProvider: this.env.STT_PROVIDER,
      speechModel: this.env.STT_SPEECH_MODEL,
      welcomeGreeting,
    });
  }

  /** Texting the case link needs the feature on, a caller number and a website the phone can reach. */
  private get textsLink(): boolean {
    return this.env.FEATURE_SMS_CASE_LINK && !(this.env.NODE_ENV === 'production' && /localhost|127\.0\.0\.1/.test(this.env.WEB_BASE_URL));
  }

  @Post(VOICE_PATHS.incoming)
  @HttpCode(200)
  @Header('Content-Type', 'text/xml')
  async incoming(@Body() body: TwilioBody): Promise<string> {
    const { CallSid, From } = body;
    const log = this.logger.logger.child({ callSid: CallSid });
    if (!this.db.isReady()) {
      log.warn('database not ready, line closed');
      return sayAndHangupTwiml(CLOSED_LINE);
    }
    const now = this.clock.now();
    const refusal = await refuseCall({ from: normalizePhone(From), now, liveCalls: await this.store.liveCallCount() }, { env: this.env, usage: this.usage, limiter: this.limiter });
    if (refusal) {
      log.warn({ refusal }, 'call refused by a cost guard');
      return sayAndHangupTwiml(REFUSAL_LINES[refusal]);
    }

    const result = await this.store.startCall({
      callSid: CallSid,
      from: From,
      maxCallMinutes: this.env.LIMIT_CALL_MINUTES,
      investigationDays: this.env.LIMIT_INVESTIGATION_DAYS,
      callsPerDay: this.env.LIMIT_CALLS_PER_PLAYER_PER_DAY,
      now,
    });
    if (result.kind === 'busy') {
      log.info('caller already has a live session');
      return sayAndHangupTwiml('Your investigation is already open on another call. Hang up there first, then call again.');
    }
    if (result.kind === 'player-daily') {
      log.info('player reached the daily call limit');
      return sayAndHangupTwiml(REFUSAL_LINES['player-daily']);
    }
    if (result.kind === 'no-story') {
      log.error('no published story to start an investigation');
      return sayAndHangupTwiml('The case files are not ready yet. Please call back later.');
    }

    const book = await this.catalog.book(result.storyTemplateId);
    if (!book) {
      log.error({ storyTemplateId: result.storyTemplateId }, 'story content missing');
      return sayAndHangupTwiml('The case files are not ready yet. Please call back later.');
    }
    const greeting = openingLine(book, {
      callNumber: result.callNumber,
      discovered: result.discovered,
      anonymous: result.anonymous,
      caseCode: result.caseCode,
      textingLink: this.textsLink && !result.anonymous,
    });
    log.info({ callSessionId: result.callSessionId, isNewPlayer: result.isNewPlayer, anonymous: result.anonymous, callNumber: result.callNumber, retry: result.retry }, 'call connected');
    return this.relayTwiml(result.host, result.relayToken, greeting);
  }

  // <Connect action>: Twilio calls this when a relay session ends. A handoff carries the next character.
  @Post(VOICE_PATHS.connectAction)
  @HttpCode(200)
  @Header('Content-Type', 'text/xml')
  async connectAction(@Body() body: TwilioBody): Promise<string> {
    const { CallSid, CallStatus, SessionStatus, HandoffData, ErrorCode, ErrorMessage } = body;
    const log = this.logger.logger.child({ callSid: CallSid });
    if (!this.db.isReady()) {
      log.warn('database not ready, hanging up');
      return hangupTwiml();
    }
    if (ErrorCode) log.error({ ErrorCode, ErrorMessage, SessionStatus }, 'relay session ended with an error');

    let nextCharacterId: string | undefined;
    if (HandoffData) {
      try {
        nextCharacterId = (JSON.parse(HandoffData) as { nextCharacterId?: string }).nextCharacterId;
      } catch {
        log.warn('HandoffData is not JSON');
      }
    }
    if (nextCharacterId && CallStatus === 'in-progress') {
      const handoff = await this.store.prepareHandoff({ callSid: CallSid, characterId: nextCharacterId });
      if (handoff) {
        log.info({ character: handoff.character.slug }, 'handoff reconnect');
        return this.relayTwiml(handoff.character, handoff.relayToken);
      }
      log.warn({ nextCharacterId }, 'handoff refused: character not in this investigation');
    }
    await this.store.endCall({ callSid: CallSid, status: ErrorCode ? 'failed' : 'ended', reason: SessionStatus ?? 'relay-ended' });
    return hangupTwiml();
  }

  // Number's status callback: releases the active-call lock on hang-up (PRD 6.3), counts the minutes
  // against the caps, and texts the case link once per investigation.
  @Post(VOICE_PATHS.status)
  @HttpCode(204)
  async status(@Body() body: TwilioBody): Promise<void> {
    const { CallSid, CallStatus, CallDuration } = body;
    if (!this.db.isReady()) throw new ServiceUnavailableException();
    if (!TERMINAL_CALL_STATUSES.has(CallStatus)) return;
    const durationSeconds = Number.parseInt(CallDuration ?? '', 10);
    const seconds = Number.isFinite(durationSeconds) && durationSeconds >= 0 ? durationSeconds : undefined;
    await this.store.endCall({ callSid: CallSid, status: CallStatus === 'completed' ? 'ended' : 'failed', reason: CallStatus, durationSeconds: seconds });
    if (seconds) await this.usage.add({ callSeconds: seconds }, this.clock.now());
    this.logger.info({ callSid: CallSid, CallStatus, durationSeconds: seconds }, 'call ended');
    if (CallStatus === 'completed' && this.textsLink) await this.textCaseLink(CallSid);
  }

  private async textCaseLink(callSid: string): Promise<void> {
    try {
      const claim = await this.cases.claimCaseLink(callSid);
      if (!claim) return;
      const token = await this.cases.issueAccessToken(claim.investigationId);
      const link = `${this.env.WEB_BASE_URL}/open?t=${encodeURIComponent(token)}`;
      const sent = await this.sms.send({ to: claim.phoneNumber, body: `Mystery Inc. Your case file is ready, detective: ${link} (case code ${claim.caseCode})` });
      await this.usage.add({ smsSent: 1 }, this.clock.now());
      this.logger.info({ callSid, provider: this.sms.provider, messageId: sent.id }, 'case link texted');
    } catch (err) {
      this.logger.error({ err, callSid }, 'case link text failed');
    }
  }
}
