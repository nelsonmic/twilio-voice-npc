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

export function generateCaseCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 6; i += 1) code += CASE_CODE_ALPHABET[Math.floor(random() * CASE_CODE_ALPHABET.length)];
  return code;
}

/** "K7MQ2P" -> "K. 7. M. Q. 2. P." so TTS reads it one character at a time. */
export function speakableCode(code: string): string {
  return code.split('').join('. ') + '.';
}
