import { test } from 'vitest';
import assert from 'node:assert/strict';
import { generateCaseCode, normalizePhone, speakableCode } from '../src/modules/players/phone.js';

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
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(speakableCode('K7M'), 'K. 7. M.');
});
