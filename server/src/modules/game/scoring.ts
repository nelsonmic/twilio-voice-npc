import type { AccusationInput, ScoreLine } from '@mystery-inc/shared';
import type { StoryBook, StoryTruth } from '../story/story-book.js';

// Deterministic scoring (PRD 12.4): the backend compares the accusation with the structured
// truth. No LLM is involved, so the same answer always gets the same score.

export const SCORE_WEIGHTS = { culprit: 40, motive: 20, reconstruction: 20, evidence: 15, contradictions: 5 } as const;

export interface Score {
  score: number;
  maxScore: number;
  isCorrect: boolean;
  breakdown: ScoreLine[];
}

export class AccusationError extends Error {}

/** Rejects options that do not exist and evidence the player never found. */
export function checkAccusation(book: StoryBook, known: ReadonlySet<string>, input: AccusationInput): void {
  const { accusation } = book.content;
  if (!book.suspects.some((s) => s.slug === input.culprit)) throw new AccusationError('unknown suspect');
  if (!accusation.motives.some((o) => o.key === input.motive)) throw new AccusationError('unknown motive');
  if (!accusation.methods.some((o) => o.key === input.method)) throw new AccusationError('unknown method');
  if (!accusation.times.some((o) => o.key === input.time)) throw new AccusationError('unknown time');
  for (const key of input.evidence) {
    const kind = book.kindOf(key);
    if ((kind !== 'evidence' && kind !== 'statement') || !known.has(key)) throw new AccusationError('evidence not found in this investigation');
  }
  for (const key of input.contradictions) {
    if (book.kindOf(key) !== 'contradiction' || !known.has(key)) throw new AccusationError('contradiction not found in this investigation');
  }
}

export function scoreAccusation(book: StoryBook, truth: StoryTruth, input: AccusationInput): Score {
  const w = SCORE_WEIGHTS;
  const lines: ScoreLine[] = [];
  const culprit = input.culprit === truth.culprit;
  lines.push({ label: 'Culprit', max: w.culprit, points: culprit ? w.culprit : 0, note: culprit ? 'Right person.' : 'Wrong person.' });
  const motive = input.motive === truth.motive;
  lines.push({ label: 'Motive', max: w.motive, points: motive ? w.motive : 0, note: motive ? 'Right reason.' : 'Wrong reason.' });

  const method = input.method === truth.method;
  const time = input.time === truth.time;
  const half = w.reconstruction / 2;
  lines.push({
    label: 'Method and time',
    max: w.reconstruction,
    points: (method ? half : 0) + (time ? half : 0),
    note: `${method ? 'Method right' : 'Method wrong'}, ${time ? 'time right' : 'time wrong'}.`,
  });

  // Evidence: the share of key evidence cited, less a point for each irrelevant pick.
  const key = new Set(truth.keyEvidence);
  const cited = new Set(input.evidence);
  const hits = [...cited].filter((k) => key.has(k)).length;
  const misses = cited.size - hits;
  const evidencePoints = Math.max(0, Math.round((w.evidence * hits) / key.size) - misses);
  lines.push({ label: 'Supporting evidence', max: w.evidence, points: evidencePoints, note: `${hits} of ${key.size} key pieces found${misses ? `, ${misses} that do not bear on it` : ''}.` });

  const keyContradictions = [...book.contradictions.values()].filter((c) => c.isKey).map((c) => c.key);
  const named = keyContradictions.filter((k) => input.contradictions.includes(k)).length;
  const contradictionPoints = Math.round((w.contradictions * named) / keyContradictions.length);
  lines.push({ label: 'Key contradictions', max: w.contradictions, points: contradictionPoints, note: `${named} of ${keyContradictions.length} caught.` });

  const score = lines.reduce((n, l) => n + l.points, 0);
  return { score, maxScore: 100, isCorrect: culprit, breakdown: lines };
}
