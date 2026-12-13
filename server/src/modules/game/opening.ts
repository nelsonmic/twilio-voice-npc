import type { StoryBook } from '../story/story-book.js';
import { speakableCode } from '../players/phone.js';

/** "Margaret, his wife, Daniel, his finance director, and Elise, his assistant". */
export function introduceSuspects(book: StoryBook): string {
  const parts = book.suspects.map((s) => s.introduction ?? s.shortName);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)}` : (parts[0] ?? '');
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
    parts.push(opening.firstCall.replace('{suspects}', introduceSuspects(book)));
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
