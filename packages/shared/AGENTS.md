# Shared types

## Overview

Types and constant lists used by both `server` and `web` (investigation and call statuses, voice config, the redacted fact shape). It has no runtime dependencies and should stay that way.

## Commands

```bash
npm run build --workspace packages/shared   # compiles src to dist (CommonJS + .d.ts)
```

## Gotchas

- Server and web read the built `dist/`, not `src/`. `npm install` builds it once (postinstall), but after changing `src/index.ts` rebuild it, or the other workspaces keep seeing the old types.

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
