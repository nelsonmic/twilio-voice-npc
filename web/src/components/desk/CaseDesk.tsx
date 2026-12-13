'use client';

import { useMemo, useState } from 'react';
import type { CaseView } from '@mystery-inc/shared';
import { useFreshKeys } from '@/lib/seen';
import { Corkboard, type Selection } from './Corkboard';
import { DialogueBox } from './DialogueBox';
import { EvidenceRack } from './EvidenceRack';
import { InspectCard } from './InspectCard';
import { dialogueLines, introLine } from './lines';

/**
 * The detective's desk: the corkboard in the middle, the evidence rack beside it, and the dialogue
 * box underneath playing back what people said. Picking someone's photo makes them speak.
 */
export function CaseDesk({ view, phone, side }: { view: CaseView; phone: string | null | undefined; side: React.ReactNode }) {
  const lines = useMemo(() => dialogueLines(view, phone), [view, phone]);
  const [selected, setSelected] = useState<Selection>(null);
  const [lineIndex, setLineIndex] = useState(0);
  const foundKeys = view.evidence.filter((e) => e.found).map((e) => e.key);
  const fresh = new Set(useFreshKeys(view.investigationId, [...foundKeys, ...lines.map((l) => l.key)]));

  // A picked suspect speaks: their newest line, else their first statement.
  const suspectLine = selected?.kind === 'suspect' ? (lines.find((l) => l.slug === selected.key) ?? introLine(view, selected.key)) : null;
  const shown = suspectLine ?? lines[Math.min(lineIndex, lines.length - 1)];
  const shownIndex = suspectLine ? lines.indexOf(suspectLine) : Math.min(lineIndex, lines.length - 1);

  return (
    <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)_15rem] lg:items-start">
      <div className="order-2 grid gap-6 lg:order-1">{side}</div>

      <div className="order-1 grid gap-5 lg:order-2">
        {fresh.size ? (
          <p role="status" className="pop-in flex items-center gap-3 rounded-card border-[3px] border-ink bg-gold px-4 py-2 shadow-[0_4px_0_var(--ink)]">
            <span className="display text-[1.375rem]">New lead!</span>
            <span className="font-bold">
              {fresh.size === 1 ? 'Something new landed on the board.' : `${fresh.size} new things landed on the board.`}
            </span>
          </p>
        ) : null}
        <Corkboard view={view} selected={selected} onSelect={setSelected} fresh={fresh} />
        {selected && selected.kind !== 'suspect' ? <InspectCard view={view} selected={selected} onClose={() => setSelected(null)} /> : null}
        {shown ? (
          <DialogueBox
            line={shown}
            index={Math.max(shownIndex, 0)}
            total={lines.length}
            onNext={() => {
              if (suspectLine) setSelected(null);
              setLineIndex((Math.max(shownIndex, 0) + 1) % lines.length);
            }}
          />
        ) : null}
        {selected?.kind === 'suspect' ? <InspectCard view={view} selected={selected} onClose={() => setSelected(null)} /> : null}
      </div>

      <div className="order-3">
        <EvidenceRack evidence={view.evidence} selected={selected} onSelect={setSelected} fresh={fresh} />
      </div>
    </div>
  );
}
