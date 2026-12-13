'use client';

import { isRedacted, type CaseEvidence } from '@mystery-inc/shared';
import { Panel } from '@/components/ui/Panel';
import { EvidenceIcon, tileColor } from './icons';
import type { Selection } from './Corkboard';

/** Collected evidence as picture tiles, plus "?" tiles for what's still out there. */
export function EvidenceRack({ evidence, selected, onSelect, fresh }: { evidence: CaseEvidence[]; selected: Selection; onSelect(s: Selection): void; fresh: Set<string> }) {
  const found = evidence.filter((e) => !isRedacted(e.title));
  const hidden = evidence.length - found.length;
  return (
    <Panel title="Evidence" titleId="rack-title" bodyClassName="p-3 pt-8">
      <ul className="no-scrollbar flex gap-3 overflow-x-auto pb-1 lg:grid lg:grid-cols-2 lg:overflow-visible">
        {found.map((e) => {
          const title = isRedacted(e.title) ? '' : e.title;
          const type = isRedacted(e.evidenceType) ? '' : e.evidenceType;
          const on = selected?.kind === 'evidence' && selected.key === e.key;
          return (
            <li key={e.key} className={`w-[6.5rem] shrink-0 lg:w-auto ${fresh.has(e.key) ? 'pop-in' : ''}`}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onSelect(on ? null : { kind: 'evidence', key: e.key })}
                className={`lift flex h-full w-full cursor-pointer flex-col items-center gap-1 rounded-control border-[3px] border-ink p-2 text-center shadow-[0_3px_0_var(--ink)] ${tileColor(type)} ${on ? 'outline-[4px] outline-gold' : ''}`}
              >
                <EvidenceIcon type={type} size={30} />
                <span className="line-clamp-2 text-[0.8125rem] leading-tight font-extrabold">{title}</span>
                {fresh.has(e.key) ? <span className="rounded-chip border-2 border-ink bg-gold px-2 text-[0.75rem] font-extrabold">New</span> : null}
              </button>
            </li>
          );
        })}
        {Array.from({ length: Math.min(hidden, 2) }, (_, i) => (
          <li key={`h${i}`} className="w-[6.5rem] shrink-0 lg:w-auto">
            <span className="flex h-full min-h-[5.5rem] flex-col items-center justify-center rounded-control border-[3px] border-dashed border-ink bg-cork/40 p-2 text-center">
              <span aria-hidden className="display text-[2rem] leading-none">?</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[0.9375rem] text-ink-soft">{hidden ? `${hidden} more still hidden in the house.` : 'You have found every piece of evidence.'}</p>
    </Panel>
  );
}
