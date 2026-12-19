import type { BookCharacter, StoryBook } from '../story/story-book.js';
import { findPhrase, mentions, mentionsAny, words } from './text.js';

// Intent detection (PRD 16.2), by rules rather than the LLM, so a switch can never name a
// character that is not in this investigation (PRD 9.2).

export type Intent =
  | { kind: 'switch'; to: BookCharacter }
  | { kind: 'switch-unknown' }
  | { kind: 'repeat' }
  | { kind: 'end' }
  | { kind: 'hint' }
  | { kind: 'case-code' }
  | { kind: 'restart' }
  | { kind: 'accuse'; culprit: BookCharacter | null }
  | { kind: 'question' };

const SWITCH_LEADS = [
  'talk to', 'talk with', 'speak to', 'speak with', 'chat with', 'chat to', 'put me through to', 'put me on with',
  'connect me to', 'connect me with', 'switch to', 'go back to', 'back to', 'get me', 'bring in', 'bring me',
  'i want', 'i would like', 'id like', 'let me have', 'can i have', 'give me', 'interview', 'interrogate',
].map(words);
const STRONG_LEADS = ['talk to', 'speak to', 'speak with', 'put me through to', 'connect me to', 'connect me with', 'get me', 'bring in', 'interview', 'interrogate'].map(words);
const NOT_A_PERSON = new Set(['me', 'you', 'him', 'her', 'them', 'us', 'about', 'it', 'that', 'this', 'myself', 'again']);
const SOMEONE_ELSE = ['someone else', 'somebody else', 'another suspect', 'other suspects', 'who else', 'anyone else'];
const END = ['goodbye', 'good bye', 'bye', 'hang up', 'end the call', 'thats all for now', 'thats all for today', 'im done for now', 'talk later', 'i have to go', 'gotta go'];
const REPEAT = ['say that again', 'repeat that', 'repeat yourself', 'come again', 'pardon', 'what did you say', 'didnt catch that', 'didnt hear', 'one more time'];
const HINT = ['hint', 'clue', 'stuck', 'what should i do', 'what do i do', 'what next', 'whats next', 'where do i start', 'any ideas', 'help me', 'suggest', 'lead'];
const CASE_CODE = ['case code', 'my code', 'session code', 'website code'];
const RESTART = ['start over', 'start again', 'begin again', 'restart', 'new case', 'fresh case', 'from scratch', 'reset the case', 'reset my case'];
// Naming the killer, said to the inspector. Without a name only the plainest requests count, so
// "who killed Victor?" stays a question.
const ACCUSE_ALONE = ['accuse', 'accusation', 'arrest', 'name the killer', 'i know who did it', 'i know who killed', 'solve the case', 'solved the case', 'solved it'];
const ACCUSE_WITH_NAME = [...ACCUSE_ALONE, 'did it', 'killed him', 'killed victor', 'murdered', 'poisoned', 'the killer', 'the murderer', 'guilty', 'it was'];
const QUESTION_WORDS = new Set(['is', 'was', 'did', 'do', 'does', 'could', 'can', 'who', 'what', 'why', 'how', 'where', 'when']);
const YES = ['yes', 'yeah', 'yep', 'yup', 'sure', 'confirm', 'do it', 'go ahead', 'please do', 'correct', 'start over'];
const NO = ['no', 'nope', 'dont', 'do not', 'cancel', 'keep it', 'keep going', 'carry on', 'never mind', 'nevermind'];
const FILLER = new Set(['please', 'ok', 'okay', 'right', 'yes', 'now', 'then', 'thanks', 'thank', 'you', 'mr', 'mrs', 'miss', 'ms', 'the', 'um', 'uh', 'so', 'and', 'lets', 'hi', 'hello']);

function aliasesOf(c: BookCharacter): string[][] {
  return [c.name, c.shortName, ...c.aliases].map(words).filter((a) => a.length);
}

/**
 * The character named at the very start of `rest` (an optional "the" or title first), matched
 * exactly so "Daniel's room" never reads as "Daniel".
 */
function characterAt(book: StoryBook, rest: string[]): BookCharacter | undefined {
  let best: { c: BookCharacter; at: number; len: number } | undefined;
  for (const c of book.characters) {
    for (const alias of aliasesOf(c)) {
      const at = findPhrase(rest, alias, true);
      if (at < 0 || at > 1) continue;
      if (!best || at < best.at || (at === best.at && alias.length > best.len)) best = { c, at, len: alias.length };
    }
  }
  return best?.c;
}

export function detectIntent(book: StoryBook, activeSlug: string, utterance: string): Intent {
  const text = words(utterance);
  if (!text.length) return { kind: 'question' };

  if (mentionsAny(text, END) && text.length <= 8) return { kind: 'end' };
  if (mentionsAny(text, REPEAT) && text.length <= 8) return { kind: 'repeat' };

  if (activeSlug === book.host.slug) {
    const accusation = accusationIn(book, text);
    if (accusation) return accusation;
  }

  // A bare name ("Margaret", "the inspector please") puts that person on the line.
  const meaningful = text.filter((w) => !FILLER.has(w));
  if (meaningful.length && meaningful.length <= 3) {
    const named = characterAt(book, meaningful);
    if (named && aliasesOf(named).some((a) => a.length === meaningful.length && findPhrase(meaningful, a, true) === 0)) {
      return named.slug === activeSlug ? { kind: 'question' } : { kind: 'switch', to: named };
    }
  }

  // "Can I speak to Daniel", "put me through to the wife", "back to the inspector".
  for (const lead of SWITCH_LEADS) {
    const at = findPhrase(text, lead);
    if (at < 0) continue;
    const rest = text.slice(at + lead.length);
    const target = characterAt(book, rest);
    if (target && target.slug !== activeSlug) return { kind: 'switch', to: target };
    // "talk about Daniel" never reaches here; "talk to me" names nobody, so keep looking.
  }
  if (mentionsAny(text, SOMEONE_ELSE)) return { kind: 'switch-unknown' };
  // A clear request for someone who is not in this case ("put me through to the butler").
  for (const lead of STRONG_LEADS) {
    const at = findPhrase(text, lead);
    const next = text[at + lead.length];
    if (at >= 0 && next && !NOT_A_PERSON.has(next)) return { kind: 'switch-unknown' };
  }

  const atHost = activeSlug === book.host.slug;
  if (atHost && mentionsAny(text, CASE_CODE)) return { kind: 'case-code' };
  if (atHost && mentionsAny(text, RESTART) && text.length <= 10) return { kind: 'restart' };
  if (atHost && mentionsAny(text, HINT)) return { kind: 'hint' };
  return { kind: 'question' };
}

/** The suspect named anywhere in `text`, if exactly one is. */
export function suspectNamed(book: StoryBook, text: string[]): BookCharacter | null {
  const named = book.suspects.filter((c) => aliasesOf(c).some((a) => findPhrase(text, a, true) >= 0));
  return named.length === 1 ? named[0]! : null;
}

function accusationIn(book: StoryBook, text: string[]): Intent | null {
  const asking = QUESTION_WORDS.has(text[0] ?? '');
  const culprit = suspectNamed(book, text);
  if (culprit && !asking && mentionsAny(text, ACCUSE_WITH_NAME)) return { kind: 'accuse', culprit };
  if (mentionsAny(text, ACCUSE_ALONE) && (!asking || mentionsAny(text, ['accuse', 'arrest']))) return { kind: 'accuse', culprit };
  return null;
}

/** Which answer the caller gave to "why", "how" or "when": the option whose keywords they said most. */
export function matchOption(options: readonly { key: string; keywords?: readonly string[] }[], utterance: string): string | null {
  const text = words(utterance);
  let best: { key: string; hits: number } | null = null;
  for (const o of options) {
    const hits = (o.keywords ?? []).filter((k) => mentions(text, k)).length;
    if (hits > 0 && (!best || hits > best.hits)) best = { key: o.key, hits };
  }
  return best?.key ?? null;
}

/** The answer to "are you sure?": yes, no, or neither (then it is an ordinary turn). "No" wins a tie. */
export function confirmation(utterance: string): 'yes' | 'no' | null {
  const text = words(utterance);
  if (mentionsAny(text, NO)) return 'no';
  if (mentionsAny(text, YES)) return 'yes';
  return null;
}

/** "Margaret, Daniel or Elise": from the investigation's own records (PRD 9.3). */
export function listSuspects(book: StoryBook): string {
  const names = book.suspects.map((s) => s.shortName);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}` : (names[0] ?? '');
}
