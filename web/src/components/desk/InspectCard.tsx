'use client';

import Link from 'next/link';
import { X } from 'lucide-react';
import { isRedacted, type CaseView } from '@mystery-inc/shared';
import { Stamp } from '@/components/Stamp';
import { formatFoundIn } from '@/lib/format';
import { EvidenceIcon, tileColor } from './icons';
import type { Selection } from './Corkboard';

/** The details of whatever is picked on the board, revealed only when asked for. */
export function InspectCard({ view, selected, onClose }: { view: CaseView; selected: NonNullable<Selection>; onClose(): void }) {
  const close = (
    <button type="button" onClick={onClose} aria-label="Close" className="btn absolute -top-4 -right-3 z-10 size-11 min-h-0 bg-coral p-0 text-white">
      <X aria-hidden size={22} strokeWidth={3.5} />
    </button>
  );
  let body: React.ReactNode = null;

  if (selected.kind === 'evidence') {
    const e = view.evidence.find((x) => x.key === selected.key);
    if (!e || isRedacted(e.title)) return null;
    const type = isRedacted(e.evidenceType) ? '' : e.evidenceType;
    const names = e.concerns.map((slug) => view.suspects.find((s) => s.slug === slug)?.shortName).filter(Boolean);
    body = (
      <div className="grid gap-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]">
        <span className={`grid aspect-square w-[5.5rem] place-items-center rounded-control border-[3px] border-ink ${tileColor(type)}`}>
          <EvidenceIcon type={type} size={44} />
        </span>
        <div>
          <h3 className="text-[1.5rem]">{e.title}</h3>
          <p className="mt-1">{isRedacted(e.description) ? null : e.description}</p>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-[0.9375rem] text-ink-soft">
            <Stamp status={e.status} />
            <span>{e.inBriefing ? 'In the briefing' : formatFoundIn(e.found, 'On a call')}</span>
          </p>
          {names.length ? <p className="mt-2 font-hand text-[1.125rem] font-bold">Points at {names.join(' and ')}.</p> : null}
        </div>
      </div>
    );
  } else if (selected.kind === 'contradiction') {
    const c = view.contradictions.find((x) => x.key === selected.key);
    if (!c?.sides) return null;
    body = (
      <div>
        <h3 className="text-[1.5rem]">{isRedacted(c.summary) ? 'Stories clash' : c.summary}</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
          <p className="rounded-control border-[3px] border-ink bg-paper p-3">{c.sides[0]}</p>
          <p className="display text-center text-[1.25rem] text-red-ink">vs</p>
          <p className="rounded-control border-[3px] border-ink bg-paper p-3">{c.sides[1]}</p>
        </div>
        <p className="mt-2 text-[0.9375rem] text-ink-soft">
          {c.window ? `${c.window}. ` : ''}
          {formatFoundIn(c.found, 'Caught on a call')}
        </p>
      </div>
    );
  } else if (selected.kind === 'house') {
    const rooms = view.house.rooms;
    const left = rooms.reduce((n, r) => n + r.hidden, 0);
    body = (
      <div>
        <h3 className="text-[1.5rem]">Harrow House</h3>
        <p className="mt-1">
          {rooms.length} rooms and a garden. {left ? `${left} things are still hidden around the house.` : 'Every room has given up its secrets.'}
        </p>
        <Link href="/case/map" className="btn mt-3 bg-gold">
          Open the house map
        </Link>
      </div>
    );
  } else {
    const s = view.suspects.find((x) => x.slug === selected.key);
    if (!s) return null;
    body = (
      <div>
        <h3 className="text-[1.5rem]">{s.name}</h3>
        <p className="text-ink-soft">
          {s.role}. {s.spokenTo ? 'You have spoken to them.' : 'You have not spoken to them yet.'}
        </p>
        <p className="mt-2">
          <strong>Says they were:</strong> {s.claimedWhereabouts}
        </p>
        <Link href={`/case/suspects#${s.slug}`} className="btn mt-3 bg-gold">
          Open {s.shortName}’s file
        </Link>
      </div>
    );
  }

  return (
    <div key={`${selected.kind}-${selected.key}`} role="region" aria-label="Inspecting" className="pop-in relative rounded-card border-[3px] border-ink bg-paper p-4 shadow-[0_5px_0_var(--ink)] sm:p-5">
      {close}
      {body}
    </div>
  );
}
