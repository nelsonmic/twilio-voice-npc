'use client';

import { ChevronDown } from 'lucide-react';
import { isRedacted, type CaseView } from '@mystery-inc/shared';
import { EvidenceIcon, tileColor } from '@/components/case/icons';
import { Stamp } from '@/components/Stamp';
import { formatFoundIn } from '@/lib/format';
import { useFreshKeys } from '@/lib/seen';

/**
 * What you have found, newest first, each opening to its details. Things found since your last
 * visit on this device are marked New, so after a call you can see what it turned up.
 */
export function EvidenceList({ view }: { view: CaseView }) {
  const found = view.evidence.filter((e) => !isRedacted(e.title));
  const hidden = view.evidence.length - found.length;
  const fresh = new Set(useFreshKeys(view.investigationId, found.map((e) => e.key)));
  const names = new Map(view.suspects.map((s) => [s.slug, s.shortName]));
  const ordered = [...found].reverse();

  return (
    <section aria-labelledby="evidence-title" className="grid gap-3">
      <h2 id="evidence-title" className="lettering display text-[1.75rem] text-gold sm:text-[2rem]">
        Evidence
      </h2>
      {fresh.size ? (
        <p role="status" className="pop-in rounded-control border-[3px] border-ink bg-gold px-3 py-2 font-extrabold">
          {fresh.size === 1 ? 'Your last call turned up something new.' : `Your last call turned up ${fresh.size} new things.`}
        </p>
      ) : null}
      <ul className="grid gap-3">
        {ordered.map((e) => {
          const type = isRedacted(e.evidenceType) ? '' : e.evidenceType;
          const points = e.concerns.map((slug) => names.get(slug)).filter(Boolean);
          return (
            <li key={e.key} className={fresh.has(e.key) ? 'pop-in' : ''}>
              <details className="group rounded-card border-[3px] border-ink bg-cream shadow-[0_4px_0_var(--ink)]">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 p-2 pr-3 [&::-webkit-details-marker]:hidden">
                  <span className={`grid size-11 shrink-0 place-items-center rounded-control border-[3px] border-ink ${tileColor(type)}`}>
                    <EvidenceIcon type={type} size={24} />
                  </span>
                  <span className="min-w-0 flex-1 font-extrabold leading-tight">{e.title as string}</span>
                  {fresh.has(e.key) ? <span className="rounded-chip border-2 border-ink bg-gold px-2 text-[0.8125rem] font-extrabold">New</span> : null}
                  <ChevronDown aria-hidden size={20} strokeWidth={3} className="shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
                </summary>
                <div className="grid gap-2 px-3 pb-3">
                  {isRedacted(e.description) ? null : <p>{e.description}</p>}
                  <p className="flex flex-wrap items-center gap-2 text-[0.9375rem] text-ink-soft">
                    <Stamp status={e.status} />
                    <span>{e.inBriefing ? 'In the briefing' : formatFoundIn(e.found, 'On a call')}</span>
                  </p>
                  {points.length ? <p className="font-hand text-[1.125rem] font-bold">Points at {points.join(' and ')}.</p> : null}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
      <p className="font-bold text-cream">{hidden ? `${hidden} more still hidden. Keep asking questions.` : 'You have found every piece of evidence.'}</p>
    </section>
  );
}
