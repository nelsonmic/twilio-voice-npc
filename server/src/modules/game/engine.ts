import type { StoryBook } from '../story/story-book.js';
import type { Trigger } from '../story/story.schema.js';
import { mentionsAny, words } from './text.js';

/** At most this many new facts per reply, so a spoken answer stays short. */
export const MAX_REVEALS_PER_TURN = 2;

export interface Discovery {
  /** Statements and evidence the active character gives up in this reply, in story order. */
  revealed: string[];
  /** Timeline events and contradictions that follow from them. */
  derived: string[];
}

function triggerFires(book: StoryBook, trigger: Trigger, character: string, text: string[], known: ReadonlySet<string>): boolean {
  if (trigger.character !== character) return false;
  if (!trigger.requires.every((k) => known.has(k))) return false;
  if (!trigger.keywords.every((group) => mentionsAny(text, group))) return false;
  if (trigger.presents) {
    const evidence = book.evidence.get(trigger.presents);
    if (!evidence || !known.has(evidence.key) || !mentionsAny(text, evidence.keywords)) return false;
  }
  return true;
}

/**
 * The deterministic core (PRD 11.2): decides what the player's words unlock from the character
 * on the line. The LLM never decides this; it only voices what is returned here.
 */
export function discover(book: StoryBook, known: ReadonlySet<string>, character: string, utterance: string): Discovery {
  const text = words(utterance);
  const candidates = [
    ...book.content.statements.map((s) => ({ key: s.key, triggers: s.triggers })),
    ...book.content.evidence.filter((e) => !e.inBriefing).map((e) => ({ key: e.key, triggers: e.triggers })),
  ];
  const revealed = candidates
    .filter((c) => !known.has(c.key) && c.triggers.some((t) => triggerFires(book, t, character, text, known)))
    .slice(0, MAX_REVEALS_PER_TURN)
    .map((c) => c.key);
  return { revealed, derived: derive(book, new Set([...known, ...revealed])).filter((k) => !known.has(k)) };
}

/** Timeline events revealed by known keys, and contradictions whose two sides are both known. */
export function derive(book: StoryBook, known: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (const t of book.timeline) if (!t.inBriefing && t.revealedBy.some((k) => known.has(k))) out.push(t.key);
  for (const c of book.contradictions.values()) if (known.has(c.a) && known.has(c.b)) out.push(c.key);
  return out;
}

/** The next hint the host can give: its target is still unknown and its prerequisites are known. */
export function nextHint(book: StoryBook, known: ReadonlySet<string>): string | null {
  return book.content.hints.find((h) => !known.has(h.target) && h.after.every((k) => known.has(k)))?.text ?? null;
}

/** What a character says as they give up a fact: its authored line, else its plain text. */
export function revealLine(book: StoryBook, key: string): string {
  const s = book.statements.get(key);
  if (s) return s.reveal ?? s.text;
  const e = book.evidence.get(key);
  if (e) return e.reveal ?? e.description;
  return '';
}
