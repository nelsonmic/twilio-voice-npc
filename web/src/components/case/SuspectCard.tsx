import { ChevronDown } from 'lucide-react';
import type { CaseSuspect, CaseView } from '@mystery-inc/shared';
import { RedactionBar } from '@/components/RedactionBar';
import { Portrait } from '@/components/toon/Portrait';
import { clock12, expressionFor, formatFoundIn, signatureColor } from '@/lib/format';

/** Where this suspect stands, in a few words the player can act on. */
function standing(s: CaseSuspect): string {
  if (!s.spokenTo) return 'Not questioned yet';
  const left = s.hiddenStatements.length;
  if (!left) return 'Has told you everything';
  return `${left} more ${left === 1 ? 'thing' : 'things'} to tell you`;
}

/**
 * One suspect: photo, who they are, where they stand and the last thing they said. Their full
 * story (whereabouts, motive, every statement) opens underneath on request.
 */
export function SuspectCard({ s, view }: { s: CaseSuspect; view: CaseView }) {
  const clashes = view.contradictions.filter((c) => typeof c.summary === 'string' && c.sides?.some((side) => side.startsWith(`${s.shortName}:`)));
  const latest = s.statements.at(-1);
  const quote = latest?.text ?? s.initialStatement;
  return (
    <article id={s.slug} aria-labelledby={`s-${s.slug}`} className="scroll-mt-24 rounded-card border-[3px] border-ink bg-cream shadow-[0_5px_0_var(--ink)]">
      <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 p-4 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:p-5">
        <div className="aspect-square self-start overflow-hidden rounded-[6px] border-[3px] border-ink" style={{ background: signatureColor(s.look) }}>
          <Portrait look={s.look} name={s.name} decorative expression={latest ? expressionFor(latest.statementType) : clashes.length ? 'worried' : 'neutral'} className="h-[115%] w-full" />
        </div>
        <div className="min-w-0">
          <h3 id={`s-${s.slug}`} className="text-[1.5rem] leading-tight sm:text-[1.75rem]">
            {s.name}
          </h3>
          <p className="font-bold text-ink-soft">
            {s.role}. {standing(s)}.
          </p>
          <p className="mt-2 font-hand text-[1.125rem] leading-snug font-bold sm:text-[1.1875rem]">“{quote}”</p>
          {clashes.length ? (
            <p className="mt-3 rounded-control border-[3px] border-ink bg-coral p-2 font-bold">
              Doesn’t add up: {clashes.map((c) => c.summary as string).join(' ')}
            </p>
          ) : null}
        </div>
      </div>

      <details className="group border-t-[3px] border-ink">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 font-extrabold sm:px-5 [&::-webkit-details-marker]:hidden">
          {s.shortName}’s full story
          <ChevronDown aria-hidden size={20} strokeWidth={3} className="transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <div className="grid gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
          <p className="max-w-[65ch]">{s.description}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <p className="rounded-control border-[3px] border-ink bg-paper p-3">
              <strong className="display block text-[1.125rem]">Says they were</strong>
              {s.claimedWhereabouts}
            </p>
            <p className="rounded-control border-[3px] border-ink bg-paper p-3">
              <strong className="display block text-[1.125rem]">Why they might</strong>
              {s.apparentMotive}
            </p>
          </div>
          <ul className="grid gap-2">
            <li className="rounded-control border-[3px] border-ink bg-paper p-3">
              <p className="font-hand text-[1.125rem] leading-snug font-bold">“{s.initialStatement}”</p>
              <p className="mt-1 text-[0.875rem] text-ink-soft">First statement to the police</p>
            </li>
            {s.statements.map((st) => (
              <li key={st.key} className="rounded-control border-[3px] border-ink bg-sticky p-3">
                <p className="font-hand text-[1.125rem] leading-snug font-bold">“{st.text}”</p>
                <p className="mt-1 text-[0.875rem] text-ink-soft">
                  {st.time ? `${clock12(st.time)}. ` : ''}
                  {formatFoundIn(st.found, 'On a call')}
                </p>
              </li>
            ))}
          </ul>
          {s.hiddenStatements.length ? (
            <div className="mt-4">
              <p className="font-bold">
                Not heard yet: {s.hiddenStatements.length === 1 ? 'one more thing' : `${s.hiddenStatements.length} more things`} {s.shortName} can tell you. Ask on a call to uncover {s.hiddenStatements.length === 1 ? 'it' : 'them'}.
              </p>
              <ul className="mt-2 grid gap-2" aria-label={`${s.hiddenStatements.length} statements not heard yet`}>
                {s.hiddenStatements.map((h, j) => (
                  <li key={j} className="rounded-control border-[3px] border-dashed border-ink p-3">
                    <RedactionBar lengthHint={h.lengthHint} />
                    {h.ask ? <p className="mt-2 text-[0.9375rem] font-bold">{h.ask}</p> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </details>
    </article>
  );
}
