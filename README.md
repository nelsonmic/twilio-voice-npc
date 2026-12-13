# Mystery Inc.

A voice-first detective game for the Twilio Voice AI Hackathon (Track 2: Voice-First NPC). Call one number, question AI suspects who each have something to hide, and solve the case on the website.

Built on Twilio Programmable Voice and Conversation Relay. Product spec: [`docs/PRD.md`](docs/PRD.md).

## How the call works

```
Caller -> Twilio number -> POST /api/twilio/voice/incoming (signature checked)
       -> <Connect action><ConversationRelay url="wss://.../api/twilio/conversation-relay?token=..."/>
       -> WebSocket: Twilio sends caller speech as text (prompt), we stream the character's reply (text tokens)
       -> character switch: `config` message changes the TTS voice in-session,
          or `end` + handoffData -> POST /api/twilio/voice/connect-action reconnects in the next voice
       -> POST /api/twilio/voice/status releases the call lock on hang-up
```

## Repository

| Path | What |
|---|---|
| `server/` | Fastify 5 + TypeScript: Twilio webhooks, Conversation Relay WebSocket, game state (MongoDB, Mongoose) |
| `web/` | Next.js App Router + Tailwind 4: the case file, evidence board and accusation |
| `packages/shared/` | Types shared by both |
| `docs/PRD.md` | Product and technical requirements |

## Run locally

Requires Node 22+, Docker Desktop, a Twilio account upgraded for Conversation Relay, and ngrok.

```bash
npm install
cp server/.env.example server/.env        # fill in TWILIO_AUTH_TOKEN, PUBLIC_HOST
cp web/.env.example web/.env.local
npm run db:up && npm run db:seed          # MongoDB in Docker on 127.0.0.1:27018
npm run dev                               # server :9101, web :3100
ngrok http 9101                           # put the host in PUBLIC_HOST, restart the server
```

In the Twilio Console set the number's voice webhook to `https://<PUBLIC_HOST>/api/twilio/voice/incoming` (HTTP POST) and its status callback to `https://<PUBLIC_HOST>/api/twilio/voice/status`.

Without a phone: `npm run relay:sim -- "Who found the body?"` plays a signed call against the local server.

Tests: `npm test`.

## License

MIT, see [LICENSE](LICENSE).
