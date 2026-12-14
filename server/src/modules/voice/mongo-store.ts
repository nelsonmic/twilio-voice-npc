import { createHash, randomBytes, randomInt } from 'node:crypto';
import { isValidObjectId, Types } from 'mongoose';
import type { VoiceConfig } from '@mystery-inc/shared';
import { isDuplicateKey } from '../../infrastructure/database/connection.js';
import {
  CallSession,
  Character,
  ConversationTurn,
  Investigation,
  InvestigationEvent,
  Player,
  StoryTemplate,
} from '../../infrastructure/database/models.js';
import { generateCaseCode, normalizePhone } from '../players/phone.js';
import type { CharacterRef, RelaySession, StartCallResult, VoiceStore } from './store.js';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const newToken = () => randomBytes(32).toString('base64url');
/** Cryptographic randomness for case codes: they open a case file. */
const randomUnit = () => randomInt(0, 2 ** 32) / 2 ** 32;

interface CharacterLean {
  _id: Types.ObjectId;
  slug: string;
  name: string;
  voice: VoiceConfig;
}
const toRef = (c: CharacterLean): CharacterRef => ({
  id: c._id.toString(),
  slug: c.slug,
  name: c.name,
  voice: { ttsProvider: c.voice.ttsProvider, voice: c.voice.voice, language: c.voice.language },
});
const CHARACTER_FIELDS = '_id slug name voice';

/**
 * MongoDB-backed VoiceStore. A single-node local Mongo has no multi-document transactions,
 * so correctness comes from atomic single-document updates plus two partial unique indexes:
 * one_open_investigation_per_player and one_live_call_per_player.
 */
export class MongoVoiceStore implements VoiceStore {
  constructor(private readonly ping_: () => Promise<unknown>) {}

  async ping(): Promise<void> {
    await this.ping_();
  }

  async startCall(input: { callSid: string; from: string | undefined; maxCallMinutes: number; investigationDays: number; callsPerDay: number; now: Date }): Promise<StartCallResult> {
    // Twilio can retry the incoming webhook for the same call: reuse its session with a fresh token.
    const relayToken = newToken();
    const retry = await CallSession.findOneAndUpdate(
      { twilioCallSid: input.callSid, holdsLock: true },
      { $set: { relayTokenHash: hashToken(relayToken) } },
      { returnDocument: 'after' },
    ).lean();
    if (retry) {
      const host = await this.characterById(retry.activeCharacterId!.toString());
      const inv = await Investigation.findById(retry.investigationId).select('storyTemplateId caseCode discoveredKeys').lean();
      if (!host || !inv) return { kind: 'no-story' };
      return {
        kind: 'ok',
        callSessionId: retry._id.toString(),
        investigationId: retry.investigationId.toString(),
        storyTemplateId: inv.storyTemplateId.toString(),
        host,
        relayToken,
        isNewPlayer: false,
        anonymous: false,
        caseCode: inv.caseCode,
        callNumber: await CallSession.countDocuments({ investigationId: retry.investigationId }),
        discovered: inv.discoveredKeys ?? [],
        retry: true,
      };
    }

    const story = await StoryTemplate.findOne({ status: 'published' }).sort({ updatedAt: -1 }).select('_id').lean();
    if (!story) return { kind: 'no-story' };

    const { playerId, isNewPlayer, anonymous } = await this.resolvePlayer(input.from);

    // Clear a lock left behind by a call whose status callback never arrived.
    await CallSession.updateMany(
      { playerId, holdsLock: true, startedAt: { $lt: new Date(input.now.getTime() - input.maxCallMinutes * 2 * 60_000) } },
      { $set: { status: 'failed', holdsLock: false, endedAt: new Date(), disconnectReason: 'stale-lock' }, $unset: { relayTokenHash: 1 } },
    );

    if (!anonymous) {
      const since = new Date(input.now.getTime() - 86_400_000);
      const recent = await CallSession.countDocuments({ playerId, startedAt: { $gte: since } });
      if (recent >= input.callsPerDay) return { kind: 'player-daily' };
    }

    const investigation = await this.ensureOpenInvestigation(playerId, story._id, input);
    const host = await Character.findOne({ storyTemplateId: investigation.storyTemplateId, isHost: true }).select(CHARACTER_FIELDS).lean<CharacterLean>();
    if (!host) return { kind: 'no-story' };

    let session;
    try {
      session = await CallSession.create({
        playerId,
        investigationId: investigation._id,
        twilioCallSid: input.callSid,
        relayTokenHash: hashToken(relayToken),
        activeCharacterId: host._id,
      });
    } catch (error) {
      // The partial unique index is the active-call lock (PRD 6.4).
      if (isDuplicateKey(error, 'one_live_call_per_player')) return { kind: 'busy' };
      throw error;
    }
    await InvestigationEvent.create({
      investigationId: investigation._id,
      callSessionId: session._id,
      eventType: 'call_started',
      eventData: { isNewPlayer, anonymous },
    });

    return {
      kind: 'ok',
      callSessionId: session._id.toString(),
      investigationId: investigation._id.toString(),
      storyTemplateId: investigation.storyTemplateId.toString(),
      host: toRef(host),
      relayToken,
      isNewPlayer,
      anonymous,
      caseCode: investigation.caseCode,
      callNumber: await CallSession.countDocuments({ investigationId: investigation._id }),
      discovered: investigation.discoveredKeys ?? [],
      retry: false,
    };
  }

  async liveCallCount(): Promise<number> {
    return CallSession.countDocuments({ holdsLock: true });
  }

  /** Phone number when there is one (upsert, race-safe on the unique index); otherwise a new anonymous player. */
  private async resolvePlayer(from: string | undefined): Promise<{ playerId: Types.ObjectId; isNewPlayer: boolean; anonymous: boolean }> {
    const phone = normalizePhone(from);
    if (!phone) {
      const player = await Player.create({ isGuest: true });
      return { playerId: player._id, isNewPlayer: true, anonymous: true };
    }
    for (let attempt = 0; ; attempt += 1) {
      try {
        const res = await Player.findOneAndUpdate(
          { phoneNumber: phone },
          { $set: { lastSeenAt: new Date() }, $setOnInsert: { phoneNumber: phone, isGuest: true } },
          { upsert: true, returnDocument: 'after', includeResultMetadata: true },
        );
        return { playerId: res.value!._id, isNewPlayer: !res.lastErrorObject?.updatedExisting, anonymous: false };
      } catch (error) {
        if (attempt === 0 && isDuplicateKey(error)) continue; // two first calls raced; the second finds the first
        throw error;
      }
    }
  }

  /**
   * One open investigation per player, enforced by one_open_investigation_per_player (PRD 4.4).
   * An investigation older than LIMIT_INVESTIGATION_DAYS is closed as abandoned and a new one starts.
   */
  private async ensureOpenInvestigation(playerId: Types.ObjectId, storyTemplateId: Types.ObjectId, input: { investigationDays: number; now: Date }) {
    const fields = '_id storyTemplateId caseCode discoveredKeys startedAt';
    const open = await Investigation.findOne({ playerId, isOpen: true }).select(fields).lean();
    if (open) {
      const expired = open.startedAt.getTime() < input.now.getTime() - input.investigationDays * 86_400_000;
      // A case on a story that is no longer published cannot be played: start the current one.
      const retired = !open.storyTemplateId.equals(storyTemplateId);
      if (!expired && !retired) return open;
      await Investigation.updateOne({ _id: open._id, isOpen: true }, { $set: { status: 'abandoned', isOpen: false } });
      await InvestigationEvent.create({ investigationId: open._id, eventType: 'investigation_expired' });
    }
    const characters = await Character.find({ storyTemplateId }).select('_id').lean();
    for (let attempt = 0; ; attempt += 1) {
      try {
        const created = await Investigation.create({
          playerId,
          storyTemplateId,
          status: 'active',
          isOpen: true,
          caseCode: generateCaseCode(randomUnit),
          characters: characters.map((c) => ({ characterId: c._id })),
        });
        await InvestigationEvent.create({ investigationId: created._id, eventType: 'investigation_created' });
        return { _id: created._id, storyTemplateId: created.storyTemplateId, caseCode: created.caseCode, discoveredKeys: [] as string[], startedAt: created.startedAt };
      } catch (error) {
        if (attempt < 3 && isDuplicateKey(error, 'caseCode_1')) continue; // case code collision: draw another
        if (!isDuplicateKey(error, 'one_open_investigation_per_player')) throw error;
        const winner = await Investigation.findOne({ playerId, isOpen: true }).select(fields).lean();
        if (!winner) throw error;
        return winner;
      }
    }
  }

  private async characterById(id: string): Promise<CharacterRef | null> {
    const c = await Character.findById(id).select(CHARACTER_FIELDS).lean<CharacterLean>();
    return c ? toRef(c) : null;
  }

  async findRelaySession(relayToken: string): Promise<RelaySession | null> {
    const session = await CallSession.findOne({ relayTokenHash: hashToken(relayToken), holdsLock: true }).lean();
    if (!session?.activeCharacterId) return null;
    const character = await this.characterById(session.activeCharacterId.toString());
    if (!character) return null;
    return {
      callSessionId: session._id.toString(),
      investigationId: session.investigationId.toString(),
      twilioCallSid: session.twilioCallSid,
      activeCharacter: character,
    };
  }

  async markLive(callSessionId: string, relaySessionId: string): Promise<void> {
    await CallSession.updateOne({ _id: callSessionId, status: 'ringing' }, { $set: { status: 'live', relaySessionId } });
  }

  async recordTurn(input: {
    callSessionId: string;
    investigationId: string;
    characterId: string | null;
    speaker: 'player' | 'character' | 'system';
    content: string;
    interrupted?: boolean;
  }): Promise<void> {
    if (!input.content) return;
    await ConversationTurn.create({
      investigationId: input.investigationId,
      callSessionId: input.callSessionId,
      characterId: input.characterId ?? undefined,
      speaker: input.speaker,
      content: input.content,
      interrupted: input.interrupted ?? false,
    });
  }

  async prepareHandoff(input: { callSid: string; characterId: string }): Promise<{ character: CharacterRef; relayToken: string } | null> {
    if (!isValidObjectId(input.characterId)) return null;
    const session = await CallSession.findOne({ twilioCallSid: input.callSid, holdsLock: true }).select('_id investigationId').lean();
    if (!session) return null;
    // The backend authorises every switch: the character must be available in this call's investigation.
    const allowed = await Investigation.exists({
      _id: session.investigationId,
      characters: { $elemMatch: { characterId: input.characterId, status: 'available' } },
    });
    if (!allowed) return null;
    const character = await this.characterById(input.characterId);
    if (!character) return null;

    const relayToken = newToken();
    const updated = await CallSession.updateOne(
      { _id: session._id, holdsLock: true },
      { $set: { activeCharacterId: input.characterId, relayTokenHash: hashToken(relayToken) } },
    );
    if (updated.modifiedCount === 0) return null;
    await InvestigationEvent.create({
      investigationId: session.investigationId,
      callSessionId: session._id,
      eventType: 'character_switch',
      eventData: { characterId: input.characterId, via: 'handoff' },
    });
    return { character, relayToken };
  }

  async endCall(input: { callSid: string; status: 'ended' | 'failed'; reason: string; durationSeconds?: number }): Promise<void> {
    await CallSession.updateOne(
      { twilioCallSid: input.callSid, holdsLock: true },
      { $set: { status: input.status, holdsLock: false, endedAt: new Date(), disconnectReason: input.reason }, $unset: { relayTokenHash: 1 } },
    );
    // The final status callback carries the duration; it may arrive after the lock is released.
    if (input.durationSeconds !== undefined) {
      await CallSession.updateOne({ twilioCallSid: input.callSid }, { $set: { durationSeconds: input.durationSeconds } });
    }
  }
}
