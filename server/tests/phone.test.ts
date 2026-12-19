import { test } from 'vitest';
import assert from 'node:assert/strict';
import { CASE_CODE_PATTERN, caseCodeLine, generateCaseCode, normalizePhone, speakableCode, spelledCode } from '../src/modules/players/phone.js';

test('normalizes valid numbers to E.164', () => {
  assert.equal(normalizePhone('+1 (415) 555-2671'), '+14155552671');
  assert.equal(normalizePhone('+2348031234567'), '+2348031234567');
  assert.equal(normalizePhone('2348031234567'), '+2348031234567');
});

test('withheld, client and invalid caller IDs have no number', () => {
  for (const raw of ['anonymous', 'Restricted', '', undefined, 'client:alice', 'sip:a@b.com', '+266696687', '12']) {
    assert.equal(normalizePhone(raw), null, String(raw));
  }
});

test('case codes avoid look-alike characters and read one character at a time', () => {
  const code = generateCaseCode();
  assert.match(code, /^[A-HJ-NP-Z2-9]{4}$/);
  assert.equal(speakableCode('K7M'), 'K. 7. M.');
});

test('the website takes new 4-character codes and older 6-character ones, nothing else', () => {
  for (const ok of ['K7MQ', 'K7MQ2P']) assert.match(ok, CASE_CODE_PATTERN);
  for (const bad of ['K7M', 'K7MQ2', 'K7MQ2PX', 'K0MQ', 'K1MQ']) assert.doesNotMatch(bad, CASE_CODE_PATTERN);
});

test('a case code is spelled with a word per letter, then said once more plainly', () => {
  assert.equal(spelledCode('B7DP'), 'B as in Bravo. 7. D as in Delta. P as in Papa.');
  assert.equal(caseCodeLine('B7DP'), 'Your case code for the website is B as in Bravo. 7. D as in Delta. P as in Papa. Once more: B. 7. D. P.');
});
