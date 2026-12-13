# Web

## Overview

The player's case file website: the landing page now, then the case screens (briefing, suspects, evidence board, timeline, call history, accusation, results). It only shows what the player has discovered; PRD section 21 governs how it looks.

## Key files

| File | Owns |
|---|---|
| `src/styles/tokens.css` | Every colour, size, space and motion token (PRD 21.4) |
| `src/styles/globals.css` | Tailwind import and the `@theme` map from tokens to utilities |
| `src/lib/fonts.ts` | The three faces: Anybody, Public Sans, IBM Plex Mono |
| `src/app/` | App Router pages: landing, layout, 404 |
| `src/components/CallBar.tsx` | The call button and number |
| `src/components/landing/` | Title morph (GSAP), the three.js study scene and its still fallback |

## Commands

```bash
npm run dev --workspace web        # next dev on :3100
npm run typecheck --workspace web
npm run build --workspace web      # stop the dev server first: both write to .next
```

## Conventions

- Style with token utilities only (`bg-surface`, `text-muted`, `font-display`). `@theme` sets `--color-*: initial`, so Tailwind's default palette does not exist here; never add raw hex.
- Fonts come only from `src/lib/fonts.ts`. No other face is loaded.
- Build every screen for 390px and 1440px together, with `/unvibe`, and audit it before calling it done.
- Heavy motion (GSAP, three.js) is imported dynamically inside effects, is `aria-hidden`, and is skipped entirely under reduced motion.
- Undiscovered story text never reaches the browser; a redaction bar gets a length hint only.

## Gotchas

- `NEXT_PUBLIC_*` values are inlined at build time. The call bar renders nothing while `NEXT_PUBLIC_GAME_PHONE_NUMBER` is empty.
- There is no lint script yet; only `typecheck` runs.
- GSAP (with MorphSVG) is under GSAP's own no charge licence, not MIT. Keep that noted for the public repo.

## Related specs

- Spec 0001, config and secrets standard (in the workspace's `docs/specs/_root/`, outside this repo): web env goes through `src/config/env.ts`.

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
