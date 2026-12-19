import { parsePhoneNumberFromString } from 'libphonenumber-js';

/**
 * Normalise a caller number to E.164 (PRD 5.1). Returns null when there is no usable
 * number: withheld caller ID ("anonymous", "restricted"), Twilio Client identities
 * ("client:alice"), SIP URIs, or anything that doesn't parse as a valid phone number.
 */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (value === '' || /^(anonymous|restricted|unknown|private|unavailable)$/i.test(value)) return null;
  if (/^(client|sip):/i.test(value)) return null;
  const parsed = parsePhoneNumberFromString(value.startsWith('+') ? value : `+${value.replace(/^00/, '')}`);
  if (!parsed || !parsed.isValid()) return null;
  return parsed.number;
}

const CASE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I: read aloud on a call

/** Characters in a new case code. Codes made before 2026-12-19 have 6 and stay valid until they expire. */
export const CASE_CODE_LENGTH = 4;

/** A code the website accepts: today's length or the older 6-character one. */
export const CASE_CODE_PATTERN = /^[A-Z2-9]{4}$|^[A-Z2-9]{6}$/;

export function generateCaseCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < CASE_CODE_LENGTH; i += 1) code += CASE_CODE_ALPHABET[Math.floor(random() * CASE_CODE_ALPHABET.length)];
  return code;
}

/** "K7MQ" -> "K. 7. M. Q." so TTS reads it one character at a time. */
export function speakableCode(code: string): string {
  return code.split('').join('. ') + '.';
}

/** Words that keep letters apart on a phone line, where B, D, P and V sound alike. */
const LETTER_WORDS: Record<string, string> = {
  A: 'Alpha', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel',
  J: 'Juliet', K: 'Kilo', L: 'Lima', M: 'Mike', N: 'November', P: 'Papa', Q: 'Quebec', R: 'Romeo',
  S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu',
};

/** "K7MQ" -> "K as in Kilo. 7. M as in Mike. Q as in Quebec." Numbers are said as they are. */
export function spelledCode(code: string): string {
  return code
    .split('')
    .map((c) => (LETTER_WORDS[c] ? `${c} as in ${LETTER_WORDS[c]}.` : `${c}.`))
    .join(' ');
}

/** The case code spelled out with a word per letter, then said once more plainly. */
export function caseCodeLine(code: string): string {
  return `Your case code for the website is ${spelledCode(code)} Once more: ${speakableCode(code)}`;
}
