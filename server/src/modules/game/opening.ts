import type { StoryBook } from '../story/story-book.js';
import { caseCodeLine } from '../players/phone.js';

/** "Margaret, his wife, Daniel, his finance director, and Elise, his assistant". */
export function introduceSuspects(book: StoryBook): string {
  const parts = book.suspects.map((s) => s.introduction ?? s.shortName);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)}` : (parts[0] ?? '');
}

/** How to move around the call, said once on a first call. */
export const SWITCH_TIP = 'Say a name any time to switch, or ask for me if you get stuck or need your code again.';

/** A returning caller may not have kept the code, so they hear how to get it back. */
export const CODE_REMINDER = 'Ask me if you need your case code again.';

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
  input: { callNumber: number; discovered: readonly string[]; caseCode: string; textingLink: boolean },
): string {
  const { opening } = book.content;
  const texting = input.textingLink ? ' I will also text you a link to the case file after this call.' : '';
  if (input.callNumber <= 1) {
    // Every first caller hears the code: it is the only way into the case file without a text.
    const intro = opening.firstCall.replace('{suspects}', introduceSuspects(book));
    return beforeQuestion(intro, `${caseCodeLine(input.caseCode)}${texting} ${SWITCH_TIP}`);
  }
  const known = book.known(input.discovered);
  const total = book.discoverableKeys();
  const found = total.filter((k) => known.has(k)).length;
  const recap = found ? `You have turned up ${found} of ${total.length} leads so far.` : 'We have nothing new yet.';
  return beforeQuestion(opening.returning.replace('{recap}', recap), `${CODE_REMINDER}${texting}`);
}
