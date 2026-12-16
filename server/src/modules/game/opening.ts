import type { StoryBook } from '../story/story-book.js';
import { speakableCode } from '../players/phone.js';

/** "Margaret, his wife, Daniel, his finance director, and Elise, his assistant". */
export function introduceSuspects(book: StoryBook): string {
  const parts = book.suspects.map((s) => s.introduction ?? s.shortName);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)}` : (parts[0] ?? '');
}

/** How to move around the call, said once on a first call. */
export const SWITCH_TIP = 'Say a name any time to switch, or ask for me if you get stuck.';

/** Puts `tip` just before the closing question, so the host still ends by handing over. */
function beforeQuestion(text: string, tip: string): string {
  const cut = text.trimEnd().endsWith('?') ? text.lastIndexOf('. ', text.length - 2) : -1;
  return cut < 0 ? `${text} ${tip}` : `${text.slice(0, cut + 1)} ${tip}${text.slice(cut + 1)}`;
}

/**
 * The host's first words on a call (PRD 9.1a): one or two sentences, the suspects by name, then
 * the question that hands over. Recaps count what was found; they never invent anything.
 */
export function openingLine(
  book: StoryBook,
  input: { callNumber: number; discovered: readonly string[]; anonymous: boolean; caseCode: string; textingLink: boolean },
): string {
  const { opening } = book.content;
  const parts: string[] = [];
  if (input.callNumber <= 1) {
    parts.push(beforeQuestion(opening.firstCall.replace('{suspects}', introduceSuspects(book)), SWITCH_TIP));
  } else {
    const known = book.known(input.discovered);
    const total = book.discoverableKeys();
    const found = total.filter((k) => known.has(k)).length;
    const recap = found ? `You have turned up ${found} of ${total.length} leads so far.` : 'We have nothing new yet.';
    parts.push(opening.returning.replace('{recap}', recap));
  }
  if (input.anonymous && input.callNumber <= 1) {
    parts.push(`Your number is hidden, so here is your case code for the website: ${speakableCode(input.caseCode)}`);
  } else if (input.textingLink) {
    parts.push('I will text you a link to the case file after this call.');
  }
  return parts.join(' ');
}
