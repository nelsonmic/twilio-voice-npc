import { test } from 'vitest';
import assert from 'node:assert/strict';
import { isValidTwilioRequest, publicUrl, signTwilioRequest } from '../src/infrastructure/twilio/signature.js';
import { conversationRelayTwiml, sayAndHangupTwiml } from '../src/infrastructure/twilio/twiml.js';
import { endWithHandoff, parseInbound, voiceConfig } from '../src/infrastructure/twilio/relay-messages.js';

test('signature round-trips and fails on a different URL or params', () => {
  const url = publicUrl('game.example.test', '/api/twilio/voice/incoming');
  const params = { CallSid: 'CA1', From: '+14155552671' };
  const signature = signTwilioRequest('tok', url, params);
  assert.ok(isValidTwilioRequest({ authToken: 'tok', signature, url, params }));
  assert.ok(!isValidTwilioRequest({ authToken: 'tok', signature, url: `${url}?x=1`, params }));
  assert.ok(!isValidTwilioRequest({ authToken: 'tok', signature, url, params: { ...params, From: '+1' } }));
  assert.ok(!isValidTwilioRequest({ authToken: 'tok', signature: undefined, url, params }));
});

test('an empty or unset token never passes, even with a signature made from it', () => {
  const url = 'https://game.example.test/api/twilio/voice/incoming';
  const params = { CallSid: 'CA1' };
  for (const authToken of ['', '   ', undefined]) {
    const signature = signTwilioRequest(authToken ?? '', url, params);
    assert.equal(isValidTwilioRequest({ authToken, signature, url, params }), false);
  }
});

test('ConversationRelay TwiML carries the voice, action URL and greeting', () => {
  const xml = conversationRelayTwiml({
    relayUrl: 'wss://game.example.test/api/twilio/conversation-relay?token=abc&x=1',
    actionUrl: 'https://game.example.test/api/twilio/voice/connect-action',
    voice: { ttsProvider: 'Google', voice: 'en-US-Chirp3-HD-Charon', language: 'en-US' },
    interruptible: 'speech',
    welcomeGreeting: 'Hello, detective.',
    parameters: { callSessionId: 'cs1' },
  });
  assert.match(xml, /interruptible="speech"/);
  assert.match(xml, /<Connect action="https:\/\/game\.example\.test\/api\/twilio\/voice\/connect-action">/);
  assert.match(xml, /<ConversationRelay [^>]*url="wss:\/\/game\.example\.test\/api\/twilio\/conversation-relay\?token=abc&amp;x=1"/);
  assert.match(xml, /ttsProvider="Google"/);
  assert.match(xml, /voice="en-US-Chirp3-HD-Charon"/);
  assert.match(xml, /welcomeGreeting="Hello, detective\."/);
  assert.match(xml, /<Parameter name="callSessionId" value="cs1"\/>/);
});

test('say-and-hangup TwiML', () => {
  assert.match(sayAndHangupTwiml('Busy.'), /<Say>Busy\.<\/Say><Hangup\/>/);
});

test('relay message helpers', () => {
  assert.equal(parseInbound('not json'), null);
  assert.equal(parseInbound('{"type":"nope"}'), null);
  assert.deepEqual(parseInbound('{"type":"prompt","voicePrompt":"hi","last":true}'), { type: 'prompt', voicePrompt: 'hi', last: true });
  assert.deepEqual(voiceConfig({ ttsProvider: 'Google', voice: 'v', language: 'en-US' }), {
    type: 'config',
    language: { code: 'en-US', ttsProvider: 'Google', voice: 'v' },
  });
  assert.deepEqual(endWithHandoff({ nextCharacterId: 'c1' }), { type: 'end', handoffData: '{"nextCharacterId":"c1"}' });
});
