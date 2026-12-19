import { createHash, randomBytes } from 'node:crypto';
import { Types } from 'mongoose';
import type { AccusationInput, CallSessionStatus, InvestigationStatus, ScoreLine } from '@mystery-inc/shared';
import { CallSession, ConversationTurn, Investigation, InvestigationEvent, InvestigationSubmission, Player } from '../../infrastructure/database/models.js';
import type { CallRecord, CaseAccess, CaseRecord, CaseStore, SubmissionRecord, TurnRecord } from './case.store.js';

const hash = (token: string) => createHash('sha256').update(token).digest('hex');
/** Tokens kept per investigation; the oldest drop off. */
const MAX_TOKENS = 10;

export class MongoCaseStore implements CaseStore {
  async issueAccessToken(investigationId: string): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await Investigation.updateOne({ _id: investigationId }, { $push: { accessTokenHashes: { $each: [hash(token)], $slice: -MAX_TOKENS } } });
    return token;
  }

  async investigationByToken(token: string): Promise<CaseAccess | null> {
    if (!token || token.length > 200) return null;
    const inv = await Investigation.findOne({ accessTokenHashes: hash(token), status: { $ne: 'abandoned' } }).select('_id startedAt createdAt').lean();
    return inv ? { investigationId: inv._id.toString(), startedAt: inv.startedAt ?? inv.createdAt } : null;
  }

  async investigationByCaseCode(code: string): Promise<CaseAccess | null> {
    const inv = await Investigation.findOne({ caseCode: code, status: { $ne: 'abandoned' } }).select('_id startedAt createdAt').lean();
    return inv ? { investigationId: inv._id.toString(), startedAt: inv.startedAt ?? inv.createdAt } : null;
  }

  private async callNumbers(investigationId: string): Promise<Map<string, number>> {
    const calls = await CallSession.find({ investigationId }).sort({ startedAt: 1, _id: 1 }).select('_id').lean();
    return new Map(calls.map((c, i) => [c._id.toString(), i + 1]));
  }

  async caseRecord(investigationId: string): Promise<CaseRecord | null> {
    if (!Types.ObjectId.isValid(investigationId)) return null;
    const inv = await Investigation.findById(investigationId).lean();
    if (!inv) return null;
    const [numbers, events, speakers, submission] = await Promise.all([
      this.callNumbers(investigationId),
      InvestigationEvent.find({ investigationId, eventType: 'discovery' }).select('callSessionId eventData createdAt').lean(),
      ConversationTurn.distinct('characterId', { investigationId, speaker: 'character' }),
      InvestigationSubmission.findOne({ investigationId }).lean(),
    ]);
    const found: CaseRecord['found'] = new Map();
    for (const e of events) {
      const data = e.eventData as { key: string; from?: string };
      found.set(data.key, { from: data.from ?? null, callNumber: e.callSessionId ? (numbers.get(e.callSessionId.toString()) ?? null) : null, at: e.createdAt });
    }
    return {
      state: {
        id: investigationId,
        playerId: inv.playerId.toString(),
        storyTemplateId: inv.storyTemplateId.toString(),
        status: inv.status as InvestigationStatus,
        caseCode: inv.caseCode,
        discovered: inv.discoveredKeys ?? [],
        hintsUsed: inv.hintsUsed ?? 0,
      },
      found,
      spokenTo: new Set(speakers.filter(Boolean).map((id) => id.toString())),
      calls: numbers.size,
      startedAt: inv.startedAt ?? inv.createdAt,
      submission: submission
        ? {
            answer: submission.answer as AccusationInput,
            score: submission.score,
            isCorrect: submission.isCorrect,
            breakdown: submission.breakdown as ScoreLine[],
            submittedAt: submission.submittedAt,
          }
        : null,
    };
  }

  async calls(investigationId: string): Promise<CallRecord[]> {
    const [calls, turns, events] = await Promise.all([
      CallSession.find({ investigationId }).sort({ startedAt: 1, _id: 1 }).lean(),
      ConversationTurn.aggregate<{ _id: Types.ObjectId; turns: number; characters: Types.ObjectId[] }>([
        { $match: { investigationId: new Types.ObjectId(investigationId) } },
        { $group: { _id: '$callSessionId', turns: { $sum: 1 }, characters: { $addToSet: '$characterId' } } },
      ]),
      InvestigationEvent.find({ investigationId, eventType: 'discovery' }).select('callSessionId eventData').lean(),
    ]);
    const byCall = new Map(turns.map((t) => [t._id.toString(), t]));
    return calls.map((c, i) => {
      const t = byCall.get(c._id.toString());
      return {
        id: c._id.toString(),
        number: i + 1,
        startedAt: c.startedAt,
        durationSeconds: c.durationSeconds ?? null,
        status: c.status as CallSessionStatus,
        characterIds: (t?.characters ?? []).filter(Boolean).map((id) => id.toString()),
        discoveries: events.filter((e) => e.callSessionId?.toString() === c._id.toString()).map((e) => (e.eventData as { key: string }).key),
        turns: t?.turns ?? 0,
      };
    });
  }

  async transcript(investigationId: string, callId: string): Promise<{ call: CallRecord; turns: TurnRecord[] } | null> {
    if (!Types.ObjectId.isValid(callId)) return null;
    const call = (await this.calls(investigationId)).find((c) => c.id === callId);
    if (!call) return null;
    const rows = await ConversationTurn.find({ callSessionId: callId, investigationId }).sort({ createdAt: 1, _id: 1 }).lean();
    return {
      call,
      turns: rows.map((r) => ({
        speaker: r.speaker as TurnRecord['speaker'],
        characterId: r.characterId?.toString() ?? null,
        content: r.content,
        interrupted: r.interrupted ?? false,
        at: r.createdAt,
      })),
    };
  }

  async submit(investigationId: string, record: SubmissionRecord): Promise<boolean> {
    // Close first, atomically: only one request can move the case out of `active`.
    const closed = await Investigation.updateOne(
      { _id: investigationId, status: 'active', isOpen: true },
      { $set: { status: 'completed', isOpen: false, completedAt: record.submittedAt } },
    );
    if (closed.modifiedCount === 0) return false;
    await InvestigationSubmission.create({ investigationId, ...record });
    await InvestigationEvent.create({ investigationId, eventType: 'accusation_submitted', eventData: { score: record.score, isCorrect: record.isCorrect } });
    return true;
  }

  async claimCaseLink(callSid: string): Promise<{ investigationId: string; phoneNumber: string; caseCode: string } | null> {
    const call = await CallSession.findOne({ twilioCallSid: callSid }).select('playerId investigationId').lean();
    if (!call) return null;
    const player = await Player.findById(call.playerId).select('phoneNumber').lean();
    if (!player?.phoneNumber) return null;
    const inv = await Investigation.findOneAndUpdate(
      { _id: call.investigationId, caseLinkSentAt: { $exists: false } },
      { $set: { caseLinkSentAt: new Date() } },
      { returnDocument: 'after', projection: { caseCode: 1 } },
    ).lean();
    if (!inv) return null;
    return { investigationId: inv._id.toString(), phoneNumber: player.phoneNumber, caseCode: inv.caseCode };
  }
}
