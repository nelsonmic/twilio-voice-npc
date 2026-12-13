import { Check } from 'lucide-react';
import type { CaseView } from '@mystery-inc/shared';
import { Panel } from '@/components/ui/Panel';

/** What to do next, ticked off from the real case state. */
export function Objectives({ view }: { view: CaseView }) {
  const items = [
    ...view.suspects.map((s) => ({ key: s.slug, label: `Question ${s.shortName}`, done: s.spokenTo })),
    { key: 'lie', label: 'Catch someone in a lie', done: view.progress.contradictionsFound > 0 },
    { key: 'accuse', label: 'Name the killer', done: view.result !== null },
  ];
  const next = items.find((i) => !i.done)?.key;
  return (
    <Panel title="Case objectives" titleId="obj-title" tone="night" bodyClassName="p-3 pt-8">
      <ul className="grid gap-2">
        {items.map((i) => (
          <li key={i.key} className={`flex min-h-11 items-center gap-3 rounded-control px-2 py-1.5 ${i.key === next ? 'bg-night' : ''}`}>
            <span className={`grid size-8 shrink-0 place-items-center rounded-full border-[3px] ${i.done ? 'border-ink bg-gold text-ink' : 'border-lilac'}`}>
              {i.done ? <Check aria-hidden size={18} strokeWidth={4} /> : null}
            </span>
            <span className={i.done ? 'text-cream' : 'font-extrabold text-cream'}>
              {i.label}
              <span className="sr-only">{i.done ? ', done' : i.key === next ? ', up next' : ''}</span>
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
