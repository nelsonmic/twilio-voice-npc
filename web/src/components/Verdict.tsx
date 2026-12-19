import type { CaseResult, CaseView } from '@mystery-inc/shared';
import { Portrait } from '@/components/toon/Portrait';
import { Panel } from '@/components/ui/Panel';
import { clock12 } from '@/lib/format';

/** The case file opened: the verdict, the score, what you said and what really happened. */
export function Verdict({ result, view }: { result: CaseResult; view: CaseView }) {
  const culprit = view.suspects.find((s) => s.name === result.truth.culprit || s.shortName === result.truth.culprit);
  return (
    <div className="grid gap-10">
      <section className="pop-in grid items-center gap-6 rounded-card border-[3px] border-ink bg-cream p-5 shadow-[0_6px_0_var(--ink)] sm:grid-cols-[12rem_minmax(0,1fr)] sm:p-8">
        <div className="mx-auto aspect-[200/222] w-40 sm:w-48">
          <Portrait look={view.host.look} name={view.host.name} expression={result.isCorrect ? 'smile' : 'worried'} decorative className="h-full w-full" />
        </div>
        <div>
          <h2 className={`lettering display text-[2.5rem] sm:text-[3.75rem] ${result.isCorrect ? 'text-gold' : 'text-coral'}`}>{result.isCorrect ? 'Case closed!' : 'They got away.'}</h2>
          <p className="mt-2 text-[1.25rem] font-bold">
            {view.host.shortName}: {result.isCorrect ? 'Nicely done, detective. That will stand up in court.' : 'Not this time, detective. Read the file and you’ll see where it turned.'}
          </p>
          <p className="mt-4 inline-flex items-baseline gap-2 rounded-chip border-[3px] border-ink bg-gold px-4 py-1">
            <span className="display text-[2rem] tabular-nums">{result.score}</span>
            <span className="font-extrabold">out of {result.maxScore}</span>
          </p>
        </div>
      </section>

      <div className="grid gap-10 lg:grid-cols-2">
        <Panel title="How it scored" titleId="score-title">
          <ul className="grid gap-2">
            {result.breakdown.map((line) => (
              <li key={line.label} className="flex items-start justify-between gap-3 rounded-control border-[3px] border-ink bg-paper p-3">
                <span>
                  <strong className="display text-[1.125rem]">{line.label}</strong>
                  <span className="block text-[0.9375rem] text-ink-soft">{line.note}</span>
                </span>
                <span className="display shrink-0 text-[1.25rem] tabular-nums">
                  {line.points}/{line.max}
                </span>
              </li>
            ))}
          </ul>
          {result.missed.length ? <p className="mt-4 font-hand text-[1.1875rem] font-bold">You never found: {result.missed.join(', ')}.</p> : null}
        </Panel>

        <Panel title="You said" titleId="said-title">
          <p className="text-[1.125rem]">
            <strong>{result.answer.culprit}</strong>, {result.answer.motive.toLowerCase()}, {result.answer.method.toLowerCase()}, {result.answer.time}.
          </p>
          {result.answer.explanation ? <p className="mt-3 font-hand text-[1.1875rem] font-bold">“{result.answer.explanation}”</p> : null}
        </Panel>
      </div>

      <Panel title="What really happened" titleId="truth-title" bodyClassName="p-5 pt-9 sm:p-8 sm:pt-10">
        <div className="grid gap-6 md:grid-cols-[10rem_minmax(0,1fr)]">
          {culprit ? (
            <div className="mx-auto w-36 rotate-[-3deg] rounded-[8px] border-[3px] border-ink bg-paper p-2 shadow-[0_4px_0_var(--ink)] md:w-full">
              <div className="aspect-square overflow-hidden rounded-[6px] border-[3px] border-ink bg-coral">
                <Portrait look={culprit.look} name={culprit.name} expression="worried" decorative className="h-[115%] w-full" />
              </div>
              <p className="pt-1 text-center font-hand text-[1.125rem] font-bold">Guilty</p>
            </div>
          ) : null}
          <div>
            <p className="text-[1.25rem]">
              <strong>{result.truth.culprit}</strong>. {result.truth.solution}
            </p>
            <ol className="mt-5 grid gap-2">
              {result.truth.sequence.map((s) => (
                <li key={`${s.time}${s.event}`} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3">
                  <span className="display text-[1.125rem] tabular-nums">{clock12(s.time)}</span>
                  <span>{s.event}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Panel>
    </div>
  );
}
