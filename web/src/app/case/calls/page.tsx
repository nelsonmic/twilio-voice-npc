import type { Metadata } from 'next';
import Link from 'next/link';
import { Phone } from 'lucide-react';
import { fetchCalls } from '@/lib/api';
import { loadCase } from '@/lib/case-session';
import { formatDateTime, formatDuration, ordinal } from '@/lib/format';

export const metadata: Metadata = { title: 'Calls' };

export default async function CallsPage() {
  const { token } = await loadCase();
  const calls = await fetchCalls(token);
  return (
    <section aria-labelledby="calls-title" className="grid gap-6">
      <h2 id="calls-title" className="lettering display text-[2rem] text-gold sm:text-[2.5rem]">
        Your calls
      </h2>
      {!calls.length ? (
        <p className="max-w-xl rounded-card border-[3px] border-ink bg-cream p-5 font-bold shadow-[0_5px_0_var(--ink)]">Every call you make lands here, with a transcript you can read back.</p>
      ) : (
        <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {[...calls].reverse().map((c, i) => (
            <li key={c.id}>
              <Link
                href={`/case/calls/${c.id}`}
                className="lift flex h-full flex-col gap-2 rounded-card border-[3px] border-ink bg-cream p-5 shadow-[0_5px_0_var(--ink)]"
                style={{ rotate: `${[-1, 1, 0][i % 3]}deg` }}
              >
                <span className="flex items-center gap-3">
                  <span className="grid size-12 place-items-center rounded-full border-[3px] border-ink bg-gold">
                    <Phone aria-hidden size={22} strokeWidth={2.75} />
                  </span>
                  <span className="display text-[1.75rem]">{ordinal(c.number)} call</span>
                </span>
                <span className="font-bold text-ink-soft">
                  {formatDateTime(c.startedAt)}, {formatDuration(c.durationSeconds)}
                </span>
                <span className="font-hand text-[1.125rem] font-bold">{c.charactersSpokenTo.length ? `Spoke to ${c.charactersSpokenTo.join(', ')}` : 'Only the inspector'}</span>
                <span className="mt-auto self-start rounded-chip border-[3px] border-ink bg-mint px-3 py-0.5 font-extrabold">
                  {c.discoveries.length ? `${c.discoveries.length} new ${c.discoveries.length === 1 ? 'clue' : 'clues'}` : 'No new clues'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
