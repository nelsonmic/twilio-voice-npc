import type { Metadata } from 'next';
import { RedactionBar } from '@/components/RedactionBar';
import { Portrait } from '@/components/toon/Portrait';
import { Pin } from '@/components/ui/Pin';
import { loadCase } from '@/lib/case-session';
import { expressionFor, formatFoundIn, signatureColor } from '@/lib/format';

export const metadata: Metadata = { title: 'Suspects' };

export default async function SuspectsPage() {
  const { view } = await loadCase();
  return (
    <div className="grid gap-10">
      <h2 className="lettering display text-[2rem] text-gold sm:text-[2.5rem]">The suspects</h2>
      {view.suspects.map((s, i) => {
        const clashes = view.contradictions.filter((c) => c.sides?.some((side) => side.startsWith(`${s.shortName}:`)));
        const latest = s.statements.at(-1);
        return (
          <article id={s.slug} key={s.slug} aria-labelledby={`s-${s.slug}`} className="scroll-mt-24 grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
            <div className="relative mx-auto w-full max-w-[17rem]" style={{ rotate: `${i % 2 ? 2 : -2}deg` }}>
              <Pin color={signatureColor(s.look)} className="absolute -top-4 left-1/2 z-10 -translate-x-1/2" />
              <div className="rounded-[8px] border-[3px] border-ink bg-paper p-3 pb-2 shadow-[0_5px_0_var(--ink)]">
                <div className="aspect-square overflow-hidden rounded-[6px] border-[3px] border-ink" style={{ background: signatureColor(s.look) }}>
                  <Portrait look={s.look} name={s.name} decorative expression={latest ? expressionFor(latest.statementType) : clashes.length ? 'worried' : 'neutral'} className="h-[115%] w-full" />
                </div>
                <p className="pt-2 text-center font-hand text-[1.25rem] font-bold">{s.shortName}</p>
              </div>
            </div>

            <div className="rounded-card border-[3px] border-ink bg-cream p-5 shadow-[0_5px_0_var(--ink)] sm:p-6">
              <h3 id={`s-${s.slug}`} className="text-[2rem]">
                {s.name}
              </h3>
              <p className="font-extrabold text-ink-soft">
                {s.role}, {s.relationshipToVictim}
              </p>
              <p className="mt-3">{s.description}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <p className="rounded-control border-[3px] border-ink bg-paper p-3">
                  <strong className="display block text-[1.125rem]">Says they were</strong>
                  {s.claimedWhereabouts}
                </p>
                <p className="rounded-control border-[3px] border-ink bg-paper p-3">
                  <strong className="display block text-[1.125rem]">Why they might</strong>
                  {s.apparentMotive}
                </p>
              </div>

              <h4 className="display mt-6 text-[1.375rem]">In their own words</h4>
              <ul className="mt-3 grid gap-3">
                <li className="rounded-control border-[3px] border-ink bg-paper p-3">
                  <p className="font-hand text-[1.1875rem] leading-snug font-bold">“{s.initialStatement}”</p>
                  <p className="mt-1 text-[0.875rem] text-ink-soft">First statement to the police</p>
                </li>
                {s.statements.map((st) => (
                  <li key={st.key} className="rounded-control border-[3px] border-ink bg-sticky p-3">
                    <p className="font-hand text-[1.1875rem] leading-snug font-bold">“{st.text}”</p>
                    <p className="mt-1 text-[0.875rem] text-ink-soft">
                      {st.time ? `About ${st.time}. ` : ''}
                      {formatFoundIn(st.found, 'On a call')}
                    </p>
                  </li>
                ))}
                {s.hiddenStatements.map((h, j) => (
                  <li key={j} className="rounded-control border-[3px] border-dashed border-ink p-3">
                    <RedactionBar lengthHint={h.lengthHint} />
                  </li>
                ))}
              </ul>
              <p className="mt-3 font-bold">
                {s.hiddenStatements.length
                  ? `${s.shortName} has ${s.hiddenStatements.length} more ${s.hiddenStatements.length === 1 ? 'thing' : 'things'} to tell you.`
                  : `${s.shortName} has told you everything.`}{' '}
                {s.spokenTo ? '' : 'Ask the inspector to put you through.'}
              </p>
              {clashes.length ? (
                <div className="mt-5 rounded-control border-[3px] border-ink bg-coral p-3">
                  <h4 className="display text-[1.25rem]">Doesn’t add up</h4>
                  <ul className="mt-1 grid gap-1 font-bold">
                    {clashes.map((c) => (
                      <li key={c.key}>{typeof c.summary === 'string' ? c.summary : null}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}
