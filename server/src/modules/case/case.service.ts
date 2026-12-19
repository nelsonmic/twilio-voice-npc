import { Inject, Injectable } from '@nestjs/common';
import type { AccusationInput, CallSummary, CallTranscript, CaseResult, CaseView, FoundIn } from '@mystery-inc/shared';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { CLOCK, type Clock } from '../../infrastructure/clock.js';
import { STORY_CATALOG, type StoryCatalog } from '../game/game.store.js';
import { presentCase } from '../game/presenter.js';
import { AccusationError, checkAccusation, scoreAccusation } from '../game/scoring.js';
import type { StoryBook, StoryTruth } from '../story/story-book.js';
import { accessExpiresAt, CASE_STORE, type CallRecord, type CaseStore, type SubmissionRecord } from './case.store.js';

export class CaseNotFound extends Error {}
export class CaseClosed extends Error {}
export { AccusationError };

const optionLabel = (list: { key: string; label: string }[], key: string) => (key ? (list.find((o) => o.key === key)?.label ?? key) : 'No answer given');

/** An accusation as the caller gave it to the inspector. A part they could not answer is null. */
export interface SpokenAccusation {
  culprit: string;
  motive: string | null;
  method: string | null;
  time: string | null;
  explanation: string;
}

/** The case file API's logic: reads raw records, returns only what the browser may see. */
@Injectable()
export class CaseService {
  constructor(
    @Inject(CASE_STORE) private readonly store: CaseStore,
    @Inject(STORY_CATALOG) private readonly catalog: StoryCatalog,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  private async load(investigationId: string) {
    const record = await this.store.caseRecord(investigationId);
    const book = record ? await this.catalog.book(record.state.storyTemplateId) : null;
    if (!record || !book) throw new CaseNotFound();
    return { record, book };
  }

  async view(investigationId: string): Promise<CaseView> {
    const { record, book } = await this.load(investigationId);
    const found = new Map<string, FoundIn>();
    for (const [key, f] of record.found) {
      found.set(key, { by: f.from ? (book.character(f.from)?.shortName ?? null) : null, callNumber: f.callNumber, at: f.at.toISOString() });
    }
    const spokenTo = new Set([...record.spokenTo].map((id) => book.characterById(id)?.slug).filter((s): s is string => !!s));
    const result = record.submission ? await this.result(book, record.state.storyTemplateId, record.state.discovered, record.submission) : null;
    const view = presentCase({
      book,
      investigationId,
      caseCode: record.state.caseCode,
      status: record.state.status,
      discovered: record.state.discovered,
      found,
      spokenTo,
      calls: record.calls,
      hintsUsed: record.state.hintsUsed,
      phoneNumber: this.env.TWILIO_PHONE_NUMBER ?? null,
      result,
    });
    return { ...view, accessExpiresAt: accessExpiresAt(record.startedAt, this.env.LIMIT_INVESTIGATION_DAYS).toISOString() };
  }

  private summary(book: StoryBook, call: CallRecord): CallSummary {
    const title = (key: string) => book.evidence.get(key)?.title ?? book.statements.get(key)?.text ?? null;
    return {
      id: call.id,
      number: call.number,
      startedAt: call.startedAt.toISOString(),
      durationSeconds: call.durationSeconds,
      status: call.status,
      charactersSpokenTo: call.characterIds.map((id) => book.characterById(id)?.shortName).filter((n): n is string => !!n),
      // Only evidence and statements: timeline and contradiction keys show on their own boards.
      discoveries: call.discoveries.map(title).filter((t): t is string => !!t),
      turns: call.turns,
    };
  }

  async calls(investigationId: string): Promise<CallSummary[]> {
    const { book } = await this.load(investigationId);
    return (await this.store.calls(investigationId)).map((c) => this.summary(book, c));
  }

  async transcript(investigationId: string, callId: string): Promise<CallTranscript> {
    const { book } = await this.load(investigationId);
    const t = await this.store.transcript(investigationId, callId);
    if (!t) throw new CaseNotFound();
    return {
      call: this.summary(book, t.call),
      lines: t.turns.map((turn) => ({
        speaker: turn.speaker,
        name: turn.speaker === 'player' ? 'You' : turn.characterId ? (book.characterById(turn.characterId)?.name ?? 'Unknown') : 'System',
        content: turn.content,
        interrupted: turn.interrupted,
        at: turn.at.toISOString(),
      })),
    };
  }

  /** PRD 12.3: one final accusation, scored by rules, then the case is closed. */
  async accuse(investigationId: string, input: AccusationInput): Promise<CaseResult> {
    const { record, book } = await this.load(investigationId);
    if (record.state.status !== 'active' || record.submission) throw new CaseClosed();
    const truth = await this.catalog.truth(record.state.storyTemplateId);
    if (!truth) throw new CaseNotFound();
    const answer = { ...input, evidence: [...new Set(input.evidence)], contradictions: [...new Set(input.contradictions)] };
    checkAccusation(book, book.known(record.state.discovered), answer);
    const score = scoreAccusation(book, truth, answer);
    const submission: SubmissionRecord = { answer, score: score.score, isCorrect: score.isCorrect, breakdown: score.breakdown, submittedAt: this.clock.now() };
    if (!(await this.store.submit(investigationId, submission))) throw new CaseClosed();
    return this.resultFrom(book, truth, record.state.discovered, submission);
  }

  /**
   * The accusation made on the call. Nothing is ticked on a form, so the evidence and the lies
   * that count are the ones the player found; an unanswered why, how or when scores nothing.
   */
  async accuseByCall(investigationId: string, input: SpokenAccusation): Promise<CaseResult> {
    const { record, book } = await this.load(investigationId);
    if (record.state.status !== 'active' || record.submission) throw new CaseClosed();
    const truth = await this.catalog.truth(record.state.storyTemplateId);
    if (!truth) throw new CaseNotFound();
    if (!book.suspects.some((s) => s.slug === input.culprit)) throw new AccusationError('unknown suspect');
    const known = book.known(record.state.discovered);
    const answer: AccusationInput = {
      culprit: input.culprit,
      motive: input.motive ?? '',
      method: input.method ?? '',
      time: input.time ?? '',
      evidence: truth.keyEvidence.filter((k) => known.has(k)),
      contradictions: [...book.contradictions.values()].filter((c) => known.has(c.key)).map((c) => c.key),
      explanation: input.explanation.slice(0, 2000),
    };
    const score = scoreAccusation(book, truth, answer);
    const submission: SubmissionRecord = { answer, score: score.score, isCorrect: score.isCorrect, breakdown: score.breakdown, submittedAt: this.clock.now() };
    if (!(await this.store.submit(investigationId, submission))) throw new CaseClosed();
    return this.resultFrom(book, truth, record.state.discovered, submission);
  }

  private async result(book: StoryBook, storyTemplateId: string, discovered: string[], submission: SubmissionRecord): Promise<CaseResult | null> {
    const truth = await this.catalog.truth(storyTemplateId);
    return truth ? this.resultFrom(book, truth, discovered, submission) : null;
  }

  /** The truth is only ever built here, after a submission exists (CLAUDE.md, PRD 13.3). */
  private resultFrom(book: StoryBook, truth: StoryTruth, discovered: string[], s: SubmissionRecord): CaseResult {
    const { accusation } = book.content;
    const known = book.known(discovered);
    const name = (slug: string) => book.character(slug)?.name ?? slug;
    const label = (key: string) => book.evidence.get(key)?.title ?? book.statements.get(key)?.text ?? key;
    return {
      score: s.score,
      maxScore: 100,
      isCorrect: s.isCorrect,
      breakdown: s.breakdown,
      answer: {
        culprit: name(s.answer.culprit),
        motive: optionLabel(accusation.motives, s.answer.motive),
        method: optionLabel(accusation.methods, s.answer.method),
        time: optionLabel(accusation.times, s.answer.time),
        explanation: s.answer.explanation,
      },
      truth: {
        culprit: name(truth.culprit),
        motive: optionLabel(accusation.motives, truth.motive),
        method: optionLabel(accusation.methods, truth.method),
        time: optionLabel(accusation.times, truth.time),
        solution: truth.solution,
        sequence: truth.sequence,
      },
      missed: truth.keyEvidence.filter((k) => !known.has(k)).map(label),
      submittedAt: s.submittedAt.toISOString(),
    };
  }
}
