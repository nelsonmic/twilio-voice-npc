import Link from 'next/link';
import { Gavel, Phone } from 'lucide-react';
import type { CaseView } from '@mystery-inc/shared';
import { Portrait } from '@/components/toon/Portrait';
import { nextStep } from '@/lib/next-step';

/**
 * The anchor of the case page: the inspector telling you the one thing to do next, with the
 * button that does it. Everything else on the page is reference.
 */
export function NextStepCard({ view, phone }: { view: CaseView; phone: string | null | undefined }) {
  const step = nextStep(view);
  return (
    <section aria-labelledby="next-title" className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-end gap-3 sm:grid-cols-[9rem_minmax(0,1fr)] lg:grid-cols-[11rem_minmax(0,1fr)]">
      <Portrait
        look={view.host.look}
        name={view.host.name}
        expression={step.kind === 'closed' && view.result && !view.result.isCorrect ? 'worried' : 'smile'}
        decorative
        className="relative z-10 -mb-1 aspect-[200/222] w-full"
      />
      <div className="pop-in rounded-card border-[3px] border-ink bg-cream p-4 shadow-[0_5px_0_var(--ink)] sm:p-6">
        <h2 id="next-title" className="display text-[1.75rem] leading-tight text-balance sm:text-[2.25rem]">
          {step.title}
        </h2>
        <p className="mt-2 max-w-[60ch] text-[1.0625rem] text-pretty sm:text-[1.125rem]">{step.body}</p>

        {step.kind === 'call' ? (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            {phone ? (
              <a href={`tel:${phone}`} className="btn bg-gold">
                <Phone aria-hidden size={22} strokeWidth={2.75} />
                <span>Call {phone}</span>
              </a>
            ) : null}
            <p className="font-hand text-[1.1875rem] leading-snug font-bold">Try saying “{step.say}”</p>
          </div>
        ) : (
          <Link href="/case/accusation" className="btn mt-4 bg-gold">
            <Gavel aria-hidden size={22} strokeWidth={2.75} />
            <span>{step.kind === 'accuse' ? 'Name the killer' : 'See the verdict'}</span>
          </Link>
        )}
      </div>
    </section>
  );
}
