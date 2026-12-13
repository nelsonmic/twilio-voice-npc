import type { Metadata } from 'next';
import { Clock3 } from 'lucide-react';
import { RevealableText } from '@/components/RedactionBar';
import { Stamp } from '@/components/Stamp';
import { Portrait } from '@/components/toon/Portrait';
import { Panel } from '@/components/ui/Panel';
import { loadCase } from '@/lib/case-session';
import { formatFoundIn } from '@/lib/format';

export const metadata: Metadata = { title: 'Timeline' };

export default async function TimelinePage() {
  const { view } = await loadCase();
  const rooms = new Map(view.house.rooms.map((r) => [r.key, r.name]));
  const people = new Map([...view.suspects.map((s) => [s.slug, s] as const)]);
  const caught = view.contradictions.filter((c) => c.sides);
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
      <Panel title="Case timeline" titleId="tl-title" icon={<Clock3 aria-hidden size={20} strokeWidth={3} />} tone="night" bodyClassName="p-4 pt-9 sm:p-6 sm:pt-10">
        <ol className="relative grid gap-5 before:absolute before:top-2 before:bottom-2 before:left-[1.75rem] before:w-1.5 before:rounded-full before:bg-gold">
          {view.timeline.map((t) => {
            const who = t.characterSlug ? people.get(t.characterSlug) : undefined;
            return (
              <li key={t.key} className="relative grid grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-4">
                <span className="relative z-10 grid size-14 place-items-center overflow-hidden rounded-full border-[3px] border-ink bg-cream">
                  {who ? <Portrait look={who.look} name={who.name} decorative className="mt-3 h-[140%] w-[140%]" /> : <Clock3 aria-hidden size={26} strokeWidth={2.75} />}
                </span>
                <div className="rounded-control border-[3px] border-ink bg-cream p-3 shadow-[0_3px_0_var(--ink)]">
                  <p className="display text-[1.375rem] tabular-nums">{t.time}</p>
                  <p className="mt-0.5">{t.description}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-[0.875rem] font-bold text-ink-soft">
                    <Stamp status={t.status} />
                    {t.room ? <span>{rooms.get(t.room) ?? t.room}</span> : null}
                  </p>
                </div>
              </li>
            );
          })}
          {view.hiddenTimelineEvents ? (
            <li className="relative grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-4">
              <span className="display relative z-10 grid size-14 place-items-center rounded-full border-[3px] border-ink bg-lilac text-[1.75rem]">?</span>
              <p className="font-extrabold text-cream">
                {view.hiddenTimelineEvents} {view.hiddenTimelineEvents === 1 ? 'moment' : 'moments'} of the night still missing. Next lead?
              </p>
            </li>
          ) : null}
        </ol>
      </Panel>

      <section aria-labelledby="notes-title" className="relative mt-5">
        <h2 id="notes-title" className="absolute -top-5 left-8 z-10 rounded-control border-[3px] border-ink bg-gold px-4 py-1 text-[1.375rem] shadow-[0_3px_0_var(--ink)]">
          Case notes
        </h2>
        <div className="relative overflow-hidden rounded-card border-[3px] border-ink bg-paper py-8 pr-5 pl-10 shadow-[0_5px_0_var(--ink)]">
          <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
            <defs>
              <pattern id="ruled" width="8" height="32" patternUnits="userSpaceOnUse" y="6">
                <rect y="31" width="8" height="1.5" fill="var(--sky)" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#ruled)" />
            <rect x="26" width="2" height="100%" fill="var(--coral)" />
          </svg>
          <div className="relative">
          <p className="font-hand text-[1.25rem] font-bold">
            {view.progress.contradictionsFound} of {view.progress.contradictionsTotal} lies caught
          </p>
          <ul className="mt-3 grid gap-4">
            {view.contradictions.map((c) => (
              <li key={c.key} className="font-hand text-[1.1875rem] leading-[32px] font-bold">
                {c.sides ? (
                  <>
                    <span className="text-red-ink">✗ </span>
                    <RevealableText value={c.summary} />
                    <span className="block text-[1rem] text-ink-soft">
                      {c.sides[0]} / {c.sides[1]}. {formatFoundIn(c.found, 'Caught on a call')}.
                    </span>
                  </>
                ) : (
                  <RevealableText value={c.summary} />
                )}
              </li>
            ))}
          </ul>
          {!caught.length ? <p className="mt-4 font-hand text-[1.125rem] font-bold">Nobody slipped up yet. Ask each of them the same question.</p> : null}
          </div>
        </div>
      </section>
    </div>
  );
}
