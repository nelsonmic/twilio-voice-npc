# Server

## Overview

The game backend. Twilio sends signed voice webhooks here, the call then talks to the Conversation Relay WebSocket, and the orchestrator answers as the host or a suspect. It owns all game truth and stores it in MongoDB.

## Key files

| File | Owns |
|---|---|
| `src/index.ts` | Startup: load env, connect the database, build the app, listen |
| `src/app.ts` | `buildApp(deps)`: Fastify setup, logger redaction, `/health`, route registration |
| `src/config/env.ts` | The zod env schema and `loadEnv()` |
| `src/modules/voice/` | Webhook routes, relay socket, the `VoiceStore` interface and its MongoDB version |
| `src/modules/orchestration/responder.ts` | `CharacterResponder` (a placeholder until the real LLM lands) |
| `src/infrastructure/twilio/` | Signature check, TwiML builders, relay message types |
| `src/infrastructure/database/` | Mongoose models, connection guard, seed script |
| `tests/helpers.ts` | `TEST_ENV`, an in memory `VoiceStore` and stand in characters for tests |

## Commands

```bash
npm run dev --workspace server        # tsx watch on :9101, reads server/.env
npm test --workspace server           # node --test via tsx, no database needed
npm run typecheck --workspace server
npm run db:seed --workspace server    # local mystery-inc-dev only
npm run relay:sim --workspace server  # fake Conversation Relay client against the running server
```

## Conventions

- Feature code lives in `src/modules/<domain>/`; adapters for outside systems (Twilio, MongoDB) live in `src/infrastructure/`.
- `buildApp` takes its dependencies (`env`, `store`, `responder`) as arguments. Tests pass the in memory store and `PlaceholderResponder`, so they never touch MongoDB or an LLM.
- Read env only through `src/config/env.ts` (spec 0001). A few older direct `process.env` reads remain in `index.ts`, `connection.ts` and `seed.ts` until the config migration.
- `src/` imports use the `@/` alias, rewritten by `tsc-alias` at build. Tests import with relative `../src/...` paths.
- Twilio webhooks are form encoded and must pass the signature check before anything else runs.
- Never log request bodies, the Twilio signature header or the relay URL query string (it carries the session token). `app.ts` already redacts these; keep it that way for new routes.

## Gotchas

- `tests/` is excluded from `tsconfig.json`, so `typecheck` does not cover test files, and tsx strips types without checking them.
- The server refuses a MongoDB URI that isn't local unless `ALLOW_REMOTE_DATABASE=true`.

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
