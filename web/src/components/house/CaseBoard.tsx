'use client';

import type { CaseView } from '@mystery-inc/shared';
import { useFreshKeys } from '@/lib/seen';
import { HouseBoard } from './HouseBoard';

/** The board for an open case, marking clues found since the last look on this device. */
export function CaseBoard({ view }: { view: CaseView }) {
  const foundKeys = view.house.rooms.flatMap((r) => r.found.map((c) => c.key));
  const fresh = useFreshKeys(view.investigationId, foundKeys);
  return (
    <>
      {fresh.length ? (
        <p role="status" className="pop-in mb-4 rounded-card border-[3px] border-ink bg-gold p-4 font-extrabold shadow-[0_4px_0_var(--ink)]">
          {fresh.length === 1 ? 'A new clue landed on the board.' : `${fresh.length} new clues landed on the board.`} Look for the rooms that changed.
        </p>
      ) : null}
      <HouseBoard house={view.house} timeline={view.timeline} newKeys={fresh} />
    </>
  );
}
