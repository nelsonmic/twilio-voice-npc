'use client';

import { isRedacted, type CaseView } from '@mystery-inc/shared';
import { Portrait } from '@/components/toon/Portrait';
import { Pin } from '@/components/ui/Pin';
import { signatureColor } from '@/lib/format';
import { EvidenceIcon, tileColor } from './icons';
import { HouseSketch } from './HouseSketch';

export type Selection = { kind: 'suspect' | 'evidence' | 'contradiction' | 'house'; key: string } | null;

// Board slots, as % of the board: x, y on desktop, y on phones. Phones show fewer cards.
const SUSPECT_SLOTS = [
  [16, 23, 15],
  [50, 18, 13],
  [84, 23, 15],
] as const;
const HOUSE = [50, 56, 48] as const;
const EVIDENCE_SLOTS = [
  [13, 64, 78],
  [87, 64, 78],
  [29, 87, 88],
  [71, 87, 0],
  [50, 89, 0],
] as const;
const PAIR_NOTE: Record<string, [number, number]> = { '0-1': [33, 23], '1-2': [67, 23], '0-2': [50, 40] };

/**
 * The signature evidence board: suspects' photos along the top, the house in the middle, found
 * evidence pinned round it, and strings for what the evidence points at and whose stories clash.
 * Every pinned thing is a button; picking one shows its details (progressive disclosure).
 */
export function Corkboard({ view, selected, onSelect, fresh }: { view: CaseView; selected: Selection; onSelect(s: Selection): void; fresh: Set<string> }) {
  const found = view.evidence.filter((e) => !isRedacted(e.title));
  const pinned = found.slice(-EVIDENCE_SLOTS.length).reverse();
  const index = new Map(view.suspects.map((s, i) => [s.slug, i]));
  const byName = new Map(view.suspects.map((s, i) => [s.shortName, i]));
  const pairs = view.contradictions
    .filter((c) => c.sides)
    .map((c) => {
      const [a, b] = c.sides!.map((side) => byName.get(side.split(':')[0]) ?? -1);
      return { key: c.key, a: Math.min(a, b), b: Math.max(a, b), summary: typeof c.summary === 'string' ? c.summary : '' };
    })
    .filter((p) => p.a >= 0 && p.b >= 0);
  const notes = new Map<string, (typeof pairs)[number]>();
  for (const p of pairs) if (!notes.has(`${p.a}-${p.b}`)) notes.set(`${p.a}-${p.b}`, p);

  const strings = (mobile: boolean) => {
    const yOf = (slot: readonly [number, number, number]) => (mobile ? slot[2] : slot[1]);
    const shown = mobile ? pinned.slice(0, 3) : pinned;
    const out: { d: string; color: string; width: number; title: string; key: string }[] = [];
    const sag = (x1: number, y1: number, x2: number, y2: number) => `M${x1},${y1} Q${(x1 + x2) / 2},${Math.max(y1, y2) + 7} ${x2},${y2}`;
    shown.forEach((e, i) => {
      const slot = EVIDENCE_SLOTS[i];
      const targets = e.concerns.map((slug) => index.get(slug)).filter((n): n is number => n !== undefined);
      if (!targets.length) out.push({ key: `${e.key}-h`, d: sag(slot[0], yOf(slot), HOUSE[0], yOf(HOUSE)), color: 'var(--sky)', width: 2.5, title: 'Found at the house' });
      for (const t of targets) {
        const s = SUSPECT_SLOTS[t];
        out.push({ key: `${e.key}-${t}`, d: sag(slot[0], yOf(slot), s[0], yOf(s)), color: 'var(--gold)', width: 2.5, title: `Points at ${view.suspects[t].shortName}` });
      }
    });
    for (const p of pairs) {
      if (p.a === p.b) continue; // someone contradicting themselves gets a note, not a string
      const a = SUSPECT_SLOTS[p.a];
      const b = SUSPECT_SLOTS[p.b];
      out.push({ key: p.key, d: sag(a[0], yOf(a), b[0], yOf(b)), color: 'var(--coral)', width: 4, title: 'Stories clash' });
    }
    return out;
  };

  const overlay = (mobile: boolean) => (
    <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className={`pointer-events-none absolute inset-0 z-[1] h-full w-full ${mobile ? 'lg:hidden' : 'hidden lg:block'}`}>
      {strings(mobile).map((s) => (
        <g key={s.key}>
          <path d={s.d} fill="none" stroke="var(--ink)" strokeWidth={s.width + 2.5} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
          <path d={s.d} fill="none" stroke={s.color} strokeWidth={s.width} vectorEffect="non-scaling-stroke" strokeLinecap="round" pathLength={1} className="string-draw">
            <title>{s.title}</title>
          </path>
        </g>
      ))}
    </svg>
  );

  const place = (x: number, y: number, ym: number) => ({ '--x': `${x}%`, '--y': `${y}%`, '--ym': `${ym}%` }) as React.CSSProperties;
  const spot = 'absolute left-[var(--x)] top-[var(--ym)] lg:top-[var(--y)] -translate-x-1/2 -translate-y-1/2';
  const isSel = (kind: string, key: string) => selected?.kind === kind && selected.key === key;

  return (
    <div className="rounded-[22px] border-[3px] border-ink bg-frame p-2.5 shadow-[0_6px_0_var(--ink)] sm:p-3.5">
      <div
        className="relative aspect-[4/5] overflow-hidden rounded-[12px] border-[3px] border-ink bg-cork sm:aspect-[5/4] lg:aspect-[16/11]"
      >
        <svg aria-hidden className="absolute inset-0 h-full w-full">
          <defs>
            <pattern id="cork-dots" width="16" height="16" patternUnits="userSpaceOnUse">
              <circle cx="3" cy="4" r="1.4" fill="var(--cork-dark)" />
              <circle cx="11" cy="12" r="1.1" fill="var(--cork-dark)" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#cork-dots)" />
        </svg>
        {overlay(true)}
        {overlay(false)}

        {view.suspects.map((s, i) => {
          const [x, y, ym] = SUSPECT_SLOTS[i] ?? SUSPECT_SLOTS[0];
          return (
            <button
              key={s.slug}
              type="button"
              style={place(x, y, ym)}
              aria-pressed={isSel('suspect', s.slug)}
              onClick={() => onSelect(isSel('suspect', s.slug) ? null : { kind: 'suspect', key: s.slug })}
              className={`lift z-[2] w-[27%] cursor-pointer sm:w-[21%] lg:w-[16%] ${spot}`}
            >
              <span className="sr-only">{s.name}</span>
              <span aria-hidden className="relative block" style={{ rotate: `${[-4, 2, 4][i % 3]}deg` }}>
                <Pin color={signatureColor(s.look)} className="absolute -top-4 left-1/2 z-10 -translate-x-1/2" />
                <span className={`block rounded-[6px] border-[3px] border-ink bg-paper p-[6%] pb-1 shadow-[0_4px_0_var(--ink)] ${isSel('suspect', s.slug) ? 'outline-[4px] outline-gold' : ''}`}>
                  <span className="block aspect-square overflow-hidden rounded-[4px] border-2 border-ink bg-sky">
                    <Portrait look={s.look} name={s.name} decorative expression={s.spokenTo ? 'suspicious' : 'neutral'} className="h-[118%] w-full" />
                  </span>
                  <span className="block truncate pt-0.5 text-center font-hand text-[0.875rem] leading-tight font-bold sm:text-[1rem]">{s.shortName}</span>
                </span>
              </span>
            </button>
          );
        })}

        <button
          type="button"
          style={place(...HOUSE)}
          aria-pressed={isSel('house', 'house')}
          onClick={() => onSelect(isSel('house', 'house') ? null : { kind: 'house', key: 'house' })}
          className={`lift z-[2] w-[36%] cursor-pointer sm:w-[27%] lg:w-[21%] ${spot}`}
        >
          <span className="sr-only">Harrow House, the scene</span>
          <span aria-hidden className="relative block -rotate-2">
            <Pin color="var(--blue)" className="absolute -top-4 left-1/2 z-10 -translate-x-1/2" />
            <span className={`block rounded-[6px] border-[3px] border-ink bg-paper p-[5%] pb-1 shadow-[0_4px_0_var(--ink)] ${isSel('house', 'house') ? 'outline-[4px] outline-gold' : ''}`}>
              <HouseSketch className="block aspect-[4/3] w-full rounded-[4px] border-2 border-ink" />
              <span className="block truncate pt-0.5 text-center font-hand text-[0.875rem] font-bold sm:text-[1rem]">Harrow House</span>
            </span>
          </span>
        </button>

        {pinned.map((e, i) => {
          const [x, y, ym] = EVIDENCE_SLOTS[i];
          const title = isRedacted(e.title) ? '' : e.title;
          const type = isRedacted(e.evidenceType) ? '' : e.evidenceType;
          return (
            <button
              key={e.key}
              type="button"
              style={place(x, y, ym)}
              aria-pressed={isSel('evidence', e.key)}
              onClick={() => onSelect(isSel('evidence', e.key) ? null : { kind: 'evidence', key: e.key })}
              className={`lift z-[3] w-[30%] cursor-pointer sm:w-[22%] lg:w-[15%] ${spot} ${ym === 0 ? 'max-lg:hidden' : ''} ${fresh.has(e.key) ? 'pop-in' : ''}`}
            >
              <span aria-hidden className="relative block" style={{ rotate: `${[3, -3, 2, -2, 1][i]}deg` }}>
                <Pin color="var(--gold)" className="absolute -top-4 left-1/2 z-10 -translate-x-1/2" />
                <span className={`flex flex-col items-center gap-1 rounded-[8px] border-[3px] border-ink p-2 text-center shadow-[0_4px_0_var(--ink)] ${tileColor(type)} ${isSel('evidence', e.key) ? 'outline-[4px] outline-gold' : ''}`}>
                  <EvidenceIcon type={type} size={26} />
                  <span className="line-clamp-2 text-[0.75rem] leading-tight font-extrabold sm:text-[0.8125rem]">{title}</span>
                </span>
              </span>
              <span className="sr-only">Evidence: {title}</span>
            </button>
          );
        })}

        {[...notes.entries()].map(([pair, p]) => {
          const self = p.a === p.b;
          const [x, y] = self ? [SUSPECT_SLOTS[p.a][0], SUSPECT_SLOTS[p.a][1] + 19] : (PAIR_NOTE[pair] ?? [50, 40]);
          return (
            <button
              key={p.key}
              type="button"
              style={{ left: `${x}%`, top: `${y}%` }}
              aria-pressed={isSel('contradiction', p.key)}
              onClick={() => onSelect(isSel('contradiction', p.key) ? null : { kind: 'contradiction', key: p.key })}
              className="lift absolute z-[4] hidden w-[15%] -translate-x-1/2 -translate-y-1/2 cursor-pointer lg:block"
            >
              <span className={`block rounded-[4px] border-[3px] border-ink p-2 font-hand text-[0.9375rem] leading-tight font-bold shadow-[0_4px_0_var(--ink)] ${self ? '-rotate-3 bg-coral' : 'rotate-3 bg-sticky'}`}>
                {self ? 'Changed story!' : 'Doesn’t add up!'}
              </span>
              <span className="sr-only">: {p.summary}</span>
            </button>
          );
        })}

        {!found.length ? (
          <p className="absolute inset-x-[8%] bottom-[5%] z-[3] rotate-1 rounded-[4px] border-[3px] border-ink bg-sticky p-3 text-center font-hand text-[1rem] leading-snug font-bold shadow-[0_4px_0_var(--ink)] sm:inset-x-[25%] lg:text-[1.125rem]">
            Nothing pinned yet. Call the line and start asking questions.
          </p>
        ) : null}
      </div>
    </div>
  );
}
