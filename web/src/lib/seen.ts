'use client';

import { useEffect, useState } from 'react';

const KEY = (investigationId: string) => `mystery-inc:seen:${investigationId}`;

/**
 * Which found keys the player has not seen on this device yet, so new clues can pop onto the board.
 * Only key names are stored (never story text), and only in this browser.
 */
export function useFreshKeys(investigationId: string, keys: string[]): string[] {
  const [fresh, setFresh] = useState<string[]>([]);
  const signature = keys.join('|');
  useEffect(() => {
    let seen: string[] | null = null;
    try {
      const raw = localStorage.getItem(KEY(investigationId));
      seen = raw ? (JSON.parse(raw) as string[]) : null;
    } catch {
      seen = null;
    }
    // First visit on this device: everything counts as seen, nothing pops.
    setFresh(seen ? keys.filter((k) => !seen!.includes(k)) : []);
    try {
      localStorage.setItem(KEY(investigationId), JSON.stringify(keys));
    } catch {
      // Private mode: no "new" markers, nothing else changes.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [investigationId, signature]);
  return fresh;
}
