# Mystery Inc.

Read `docs/PRD.md` before writing code. Section 4 (core decisions) and section 28 (implementation rules) are authoritative; section 21 (design system) governs everything in `web/` and wins over any other visual suggestion.

- `server/`: Fastify 5 + TypeScript. Twilio voice webhooks under `/api/twilio/voice/*`, Conversation Relay WebSocket at `/api/twilio/conversation-relay`. The backend owns game truth; the LLM never changes canonical facts, evidence or the culprit.
- `web/`: Next.js App Router + Tailwind 4. Components use the tokens in `web/src/styles/tokens.css`, never raw hex or Tailwind's default palette. Undiscovered story text is never sent to the browser.
- `web/` design: section 21 applies the Unvibe house rules. If the `/unvibe` skill is available (it lives in the workspace outside this repo), build with it and run its audit and finish checklist on every screen; section 21 wins where it is more specific.
- `packages/shared/`: types shared by both.
- Database: MongoDB via Mongoose 8. Schemas in `server/src/infrastructure/database/models.ts`; indexes are created at server startup (no migration step). One open investigation per player and one live call per player are partial unique indexes: any write that changes an investigation's or call session's status must also set `isOpen` / `holdsLock` in the same update.

Never claim a step works without testing it, and never weaken a test to make it pass.

## Stack

- **Language / Runtime**: TypeScript 5.9, Node 22 (`.nvmrc`)
- **Workspaces**: npm workspaces: `server`, `web`, `packages/shared`
- **Server**: Fastify 5, Mongoose 8 (MongoDB 7), zod 4, twilio 6
- **Web**: Next.js 15 App Router, React 19, Tailwind 4, GSAP, three.js
- **Package manager**: npm

## Build approach

**Tracer Bullet**: every slice works end to end through phone, server, database and website; later slices thicken one strand of a thread that already runs.

## Commands

```bash
npm install                      # also builds packages/shared
npm run db:up && npm run db:seed # local MongoDB in Docker on 127.0.0.1:27018
npm run dev                      # server :9101 and web :3100
npm run build
npm test                         # server tests
npm run typecheck
npm run relay:sim                # fake Conversation Relay client against the running server
```

## Context files

- [server/AGENTS.md](server/AGENTS.md): backend layout, commands, test setup and logging rules
- [web/AGENTS.md](web/AGENTS.md): tokens, fonts, motion and responsive rules for the case file site
- [packages/shared/AGENTS.md](packages/shared/AGENTS.md): shared types and the rebuild step after changing them
