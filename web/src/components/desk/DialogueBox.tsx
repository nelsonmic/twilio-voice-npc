'use client';

import { ChevronDown } from 'lucide-react';
import { LivePortrait } from '@/components/toon/LivePortrait';
import type { Line } from './lines';

/**
 * The cartoon dialogue box: the speaker's portrait standing beside a cream panel with their name
 * on a gold tab. The arrow steps back through earlier lines.
 */
export function DialogueBox({ line, index, total, onNext }: { line: Line; index: number; total: number; onNext?: () => void }) {
  return (
    <section aria-label="Latest from the calls" className="relative grid grid-cols-[6.5rem_minmax(0,1fr)] items-end gap-2 sm:grid-cols-[10rem_minmax(0,1fr)] lg:grid-cols-[13rem_minmax(0,1fr)]">
      <LivePortrait look={line.look} name={line.speaker} expression={line.expression} cue={line.key} className="relative z-10 -mb-1 aspect-[200/222] w-full" />
      <div className="relative mt-6">
        <p className="display absolute -top-5 left-4 z-10 rounded-control border-[3px] border-ink bg-gold px-4 py-0.5 text-[1.25rem] shadow-[0_3px_0_var(--ink)] sm:text-[1.5rem]">{line.speaker}</p>
        <div className="rounded-card border-[3px] border-ink bg-cream px-4 pt-7 pb-4 shadow-[0_5px_0_var(--ink)] sm:px-6">
          <p key={line.key} className="pop-in text-[1.0625rem] leading-snug font-bold sm:text-[1.3125rem]" aria-live="polite">
            {line.text}
          </p>
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-[0.875rem] text-ink-soft">{line.note}</p>
            {total > 1 && onNext ? (
              <button type="button" onClick={onNext} className="btn min-h-11 shrink-0 bg-paper px-3 text-[0.9375rem]" aria-label={`Earlier line, ${index + 1} of ${total}`}>
                <span className="font-sans font-extrabold tabular-nums">
                  {index + 1}/{total}
                </span>
                <ChevronDown aria-hidden size={18} strokeWidth={3} />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
