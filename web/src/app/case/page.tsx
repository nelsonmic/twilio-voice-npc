import Link from 'next/link';
import { NotebookPen, Phone } from 'lucide-react';
import { EvidenceList } from '@/components/case/EvidenceList';
import { NextStepCard } from '@/components/case/NextStepCard';
import { SuspectCard } from '@/components/case/SuspectCard';
import { Verdict } from '@/components/Verdict';
import { publicEnv } from '@/config/env';
import { loadCase } from '@/lib/case-session';
import { nextStep } from '@/lib/next-step';

const NOTES = [{ href: '/case/calls', label: 'Your calls', note: 'Everything that was said', Icon: NotebookPen }];

/**
 * The case, on one page in the order you need it: what to do next (or, once it is closed, the
 * verdict), the people and what you have found. The accusation itself happens on the call.
 */
export default async function CasePage() {
  const { view } = await loadCase();
  const phone = view.phoneNumber ?? publicEnv.phoneNumber;
  const step = nextStep(view);
  const { briefing } = view;
  return (
    <div className="grid gap-12">
      {view.result ? <Verdict result={view.result} view={view} /> : <NextStepCard view={view} phone={phone} />}

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-start">
        <section aria-labelledby="suspects-title" className="grid gap-4">
          <h2 id="suspects-title" className="lettering display text-[1.75rem] text-gold sm:text-[2rem]">
            The suspects
          </h2>
          {view.suspects.map((s) => (
            <SuspectCard key={s.slug} s={s} view={view} />
          ))}
        </section>

        <div className="grid gap-12">
          <section aria-labelledby="case-title" className="grid gap-3">
            <h2 id="case-title" className="lettering display text-[1.75rem] text-gold sm:text-[2rem]">
              The case
            </h2>
            <div className="rounded-card border-[3px] border-ink bg-sticky p-4 shadow-[0_4px_0_var(--ink)]">
              <p className="font-hand text-[1.125rem] leading-snug font-bold">{briefing.summary}</p>
              <p className="mt-3 text-[0.9375rem]">
                <strong>{briefing.victim.name}</strong>, {briefing.victim.age}. {briefing.location}, {briefing.timeWindow}.
              </p>
            </div>
          </section>

          <EvidenceList view={view} />

          <nav aria-label="Case notes" className="grid gap-3">
            <h2 className="lettering display text-[1.75rem] text-gold sm:text-[2rem]">Case notes</h2>
            <ul className="grid gap-2">
              {NOTES.map(({ href, label, note, Icon }) => (
                <li key={href}>
                  <Link href={href} className="lift flex min-h-11 items-center gap-3 rounded-control border-[3px] border-ink bg-cream px-3 py-2 shadow-[0_3px_0_var(--ink)]">
                    <Icon aria-hidden size={22} strokeWidth={2.75} className="shrink-0" />
                    <span className="min-w-0">
                      <strong className="block leading-tight">{label}</strong>
                      <span className="text-[0.9375rem] text-ink-soft">{note}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>

      {!view.result && step.title !== 'Name the killer' ? (
        <section aria-labelledby="accuse-title" className="flex flex-wrap items-center justify-between gap-4 rounded-card border-[3px] border-ink bg-night-deep p-4 text-cream shadow-[0_5px_0_var(--ink)] sm:p-6">
          <div>
            <h2 id="accuse-title" className="display text-[1.5rem] sm:text-[1.75rem]">
              Already know who did it?
            </h2>
            <p className="mt-1 max-w-[60ch]">
              Call and tell {view.host.shortName || 'the inspector'} who did it. You get one accusation, and the more you have found, the more you score.
            </p>
          </div>
          {phone ? (
            <a href={`tel:${phone}`} className="btn bg-cream">
              <Phone aria-hidden size={22} strokeWidth={2.75} />
              <span>Call {phone}</span>
            </a>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
