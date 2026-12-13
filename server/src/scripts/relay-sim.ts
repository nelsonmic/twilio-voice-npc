/**
 * Simulates a Twilio call against the local server, end to end, with no phone and no Twilio cost:
 * signed incoming webhook -> TwiML -> signed WebSocket upgrade -> setup + prompts -> status callback.
 *
 *   npm run relay:sim -- "Who found the body?" "Connect me to the butler"
 *   npm run relay:sim -- --from +15005550006 "Hello"
 *
 * Writes to the local database like a real call would (player, investigation, call session, turns).
 */
import WebSocket from 'ws';
import { loadEnv } from '../config/env.js';
import { signTwilioRequest } from '../infrastructure/twilio/signature.js';
import { VOICE_PATHS } from '../modules/voice/voice-paths.js';

const { env } = loadEnv();
if (!env.TWILIO_AUTH_TOKEN || !env.PUBLIC_HOST) {
  console.error('relay:sim signs requests like Twilio: set TWILIO_AUTH_TOKEN and PUBLIC_HOST in server/.env first.');
  process.exit(1);
}
const authToken = env.TWILIO_AUTH_TOKEN;
const publicHost = env.PUBLIC_HOST;
const args = process.argv.slice(2);
const fromIdx = args.indexOf('--from');
const from = fromIdx >= 0 ? args.splice(fromIdx, 2)[1] : '+15005550006';
const prompts = args.length > 0 ? args : ['Who found the body?'];
const local = `http://127.0.0.1:${env.PORT}`;
const callSid = `CAsim${Date.now()}${Math.floor(Math.random() * 1e6)}`.padEnd(34, '0').slice(0, 34);

async function postSigned(path: string, params: Record<string, string>) {
  const signature = signTwilioRequest(authToken, `https://${publicHost}${path}`, params);
  const res = await fetch(`${local}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-twilio-signature': signature },
    body: new URLSearchParams(params).toString(),
  });
  return { status: res.status, body: await res.text() };
}

async function main() {
  const incoming = await postSigned(VOICE_PATHS.incoming, { CallSid: callSid, From: from, To: env.TWILIO_PHONE_NUMBER || '+15005550001', CallStatus: 'ringing', Direction: 'inbound' });
  console.log(`incoming webhook: ${incoming.status}\n${incoming.body}\n`);
  const match = incoming.body.match(/url="([^"]+)"/);
  if (!match) {
    console.log('no ConversationRelay in the TwiML; stopping.');
    return;
  }
  const publicRelayUrl = match[1].replace(/&amp;/g, '&');
  const localRelayUrl = publicRelayUrl.replace(`wss://${publicHost}`, `ws://127.0.0.1:${env.PORT}`);
  const signature = signTwilioRequest(authToken, publicRelayUrl, {});

  const ws = new WebSocket(localRelayUrl, { headers: { 'x-twilio-signature': signature } });
  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('unexpected-response', (_req, res) => reject(new Error(`relay upgrade refused: ${res.statusCode}`)));
    ws.once('error', reject);
  });
  // A refused relay connection now opens and is then closed by the server with a code and reason.
  ws.on('close', (code, reason) => console.log(`relay socket closed: ${code}${reason.length ? ` ${reason.toString()}` : ''}`));
  ws.send(JSON.stringify({ type: 'setup', sessionId: `VXsim${Date.now()}`, callSid, from, to: env.TWILIO_PHONE_NUMBER, direction: 'inbound', connectionType: 'initial' }));

  for (const prompt of prompts) {
    console.log(`caller: ${prompt}`);
    const reply = await new Promise<string>((resolve) => {
      let text = '';
      const onMessage = (raw: WebSocket.RawData) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'text') {
          text += msg.token;
          if (msg.last) {
            ws.off('message', onMessage);
            resolve(text);
          }
        } else {
          console.log(`  [${msg.type}] ${JSON.stringify(msg)}`);
        }
      };
      ws.on('message', onMessage);
      ws.send(JSON.stringify({ type: 'prompt', voicePrompt: prompt, lang: 'en-US', last: true }));
    });
    console.log(`agent:  ${reply.trim()}\n`);
  }

  ws.close();
  const status = await postSigned(VOICE_PATHS.status, { CallSid: callSid, CallStatus: 'completed' });
  console.log(`status callback: ${status.status} (call lock released)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
