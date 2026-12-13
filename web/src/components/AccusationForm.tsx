'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import type { AccusationForm as Form, AccusationOption, CaseSuspect } from '@mystery-inc/shared';
import { accuse } from '@/app/actions';
import { Portrait } from '@/components/toon/Portrait';
import { Panel } from '@/components/ui/Panel';
import { signatureColor } from '@/lib/format';

/**
 * The accusation: pick the suspect (their photo flips to ACCUSED), then why, how and when, and
 * back it with what you found. One shot: the file closes when it is filed.
 */
export function AccusationForm({ form, suspects, found, total }: { form: Form; suspects: CaseSuspect[]; found: number; total: number }) {
  const router = useRouter();
  const [culprit, setCulprit] = useState('');
  const [motive, setMotive] = useState('');
  const [method, setMethod] = useState('');
  const [time, setTime] = useState('');
  const [evidence, setEvidence] = useState<string[]>([]);
  const [contradictions, setContradictions] = useState<string[]>([]);
  const [explanation, setExplanation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const [pending, start] = useTransition();
  const lookOf = new Map(suspects.map((s) => [s.slug, s]));

  const missing = [!culprit && 'who', !motive && 'why', !method && 'how', !time && 'when'].filter(Boolean) as string[];
  const toggle = (list: string[], set: (v: string[]) => void, key: string) => set(list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

  const submit = () => {
    setError(null);
    start(async () => {
      const res = await accuse({ culprit, motive, method, time, evidence, contradictions, explanation: explanation.trim() });
      if (res.error) {
        setError(res.error);
        setSure(false);
      } else router.refresh();
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (missing.length) return setError(`Still to choose: ${missing.join(', ')}.`);
        setSure(true);
      }}
      className="grid gap-10"
      noValidate
    >
      <div>
        <h2 className="lettering display text-[2.25rem] text-gold sm:text-[3rem]">Name the killer</h2>
        <p className="mt-2 max-w-2xl font-bold text-cream">
          One accusation, no take backs. You have found {found} of {total} clues, and the more you cite, the more you score. You can always call again first.
        </p>
      </div>

      <fieldset>
        <legend className="display text-[1.75rem] text-cream">Who did it?</legend>
        <div className="mt-4 grid grid-cols-3 gap-3 sm:gap-6">
          {form.suspects.map((o, i) => {
            const chosen = culprit === o.key;
            const s = lookOf.get(o.key);
            return (
              <label key={o.key} className="flip block cursor-pointer" data-flipped={chosen}>
                <input type="radio" name="culprit" value={o.key} checked={chosen} onChange={() => setCulprit(o.key)} className="peer sr-only" />
                <span className="flip-inner rounded-card peer-focus-visible:outline-[4px] peer-focus-visible:outline-offset-4 peer-focus-visible:outline-gold" style={{ rotate: `${[-2, 1, 2][i % 3]}deg` }}>
                  <span className="flex flex-col rounded-[8px] border-[3px] border-ink bg-paper p-2 shadow-[0_5px_0_var(--ink)]">
                    <span className="block aspect-square overflow-hidden rounded-[6px] border-[3px] border-ink" style={{ background: signatureColor(s?.look) }}>
                      <Portrait look={s?.look ?? null} name={o.label} decorative expression="suspicious" className="h-[115%] w-full" />
                    </span>
                    <span className="mt-1 truncate text-center font-hand text-[1rem] font-bold sm:text-[1.25rem]">{o.label}</span>
                  </span>
                  <span className="flip-back flex flex-col items-center justify-center gap-2 rounded-[8px] border-[3px] border-ink bg-coral p-2 text-center shadow-[0_5px_0_var(--ink)]">
                    <span className="lettering display -rotate-6 text-[1.5rem] text-gold sm:text-[2.5rem]">Accused!</span>
                    <span className="display text-[1rem] sm:text-[1.375rem]">{o.label}</span>
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-10 lg:grid-cols-3">
        <Choice legend="Why?" name="motive" options={form.motives} value={motive} onChange={setMotive} />
        <Choice legend="How?" name="method" options={form.methods} value={method} onChange={setMethod} />
        <Choice legend="When?" name="time" options={form.times} value={time} onChange={setTime} />
      </div>

      <div className="grid gap-10 lg:grid-cols-2">
        <Picks legend="Evidence that proves it" options={form.evidence} values={evidence} onToggle={(k) => toggle(evidence, setEvidence, k)} empty="You haven’t found any evidence to cite yet." />
        <Picks legend="Lies you caught" options={form.contradictions} values={contradictions} onToggle={(k) => toggle(contradictions, setContradictions, k)} empty="You haven’t caught anyone out yet." />
      </div>

      <Panel title={<label htmlFor="explanation">Your case, in a few lines</label>} bodyClassName="p-4 pt-9">
        <textarea
          id="explanation"
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          maxLength={2000}
          rows={4}
          className="w-full rounded-control border-[3px] border-ink bg-paper p-3 font-hand text-[1.1875rem] font-bold"
        />
        <p className="mt-1 text-ink-soft">Optional. Read out with your score.</p>
      </Panel>

      {error ? (
        <p role="alert" className="rounded-control border-[3px] border-ink bg-cream p-3 font-extrabold text-red-ink">
          {error}
        </p>
      ) : null}

      {sure ? (
        <div role="alertdialog" aria-labelledby="sure-title" className="pop-in grid gap-4 rounded-card border-[3px] border-ink bg-cream p-5 shadow-[0_5px_0_var(--ink)]">
          <p id="sure-title" className="display text-[1.5rem]">
            File it? The case closes and the truth comes out.
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={submit} disabled={pending} className="btn bg-gold">
              {pending ? 'Filing…' : 'Yes, file it'}
            </button>
            <button type="button" onClick={() => setSure(false)} disabled={pending} className="btn bg-paper">
              Not yet
            </button>
          </div>
        </div>
      ) : (
        <button type="submit" className="btn min-h-14 w-full bg-gold text-[1.375rem] sm:w-fit sm:px-8">
          File the accusation
        </button>
      )}
    </form>
  );
}

function Choice({ legend, name, options, value, onChange }: { legend: string; name: string; options: AccusationOption[]; value: string; onChange(v: string): void }) {
  return (
    <fieldset>
      <legend className="display text-[1.75rem] text-cream">{legend}</legend>
      <div className="mt-3 grid gap-2.5">
        {options.map((o) => (
          <label
            key={o.key}
            className={`lift flex min-h-12 cursor-pointer items-center gap-3 rounded-control border-[3px] border-ink px-3 py-2 font-bold shadow-[0_3px_0_var(--ink)] has-[:focus-visible]:outline-[4px] has-[:focus-visible]:outline-gold ${value === o.key ? 'bg-gold' : 'bg-cream'}`}
          >
            <input type="radio" name={name} value={o.key} checked={value === o.key} onChange={() => onChange(o.key)} className="sr-only" />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Picks({ legend, options, values, onToggle, empty }: { legend: string; options: AccusationOption[]; values: string[]; onToggle(k: string): void; empty: string }) {
  return (
    <fieldset>
      <legend className="display text-[1.75rem] text-cream">{legend}</legend>
      {options.length ? (
        <div className="mt-3 grid gap-2.5">
          {options.map((o) => {
            const on = values.includes(o.key);
            return (
              <label
                key={o.key}
                className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-control border-[3px] border-ink px-3 py-2 font-bold shadow-[0_3px_0_var(--ink)] has-[:focus-visible]:outline-[4px] has-[:focus-visible]:outline-gold ${on ? 'bg-mint' : 'bg-cream'}`}
              >
                <input type="checkbox" checked={on} onChange={() => onToggle(o.key)} className="mt-1 size-5 shrink-0 accent-[var(--ink)]" />
                <span>{o.label}</span>
              </label>
            );
          })}
        </div>
      ) : (
        <p className="mt-3 font-bold text-cream">{empty}</p>
      )}
    </fieldset>
  );
}
