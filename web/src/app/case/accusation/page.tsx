import type { Metadata } from 'next';
import { AccusationForm } from '@/components/AccusationForm';
import { Verdict } from '@/components/Verdict';
import { loadCase } from '@/lib/case-session';

export const metadata: Metadata = { title: 'Accusation' };

export default async function AccusationPage() {
  const { view } = await loadCase();
  if (view.result) return <Verdict result={view.result} view={view} />;
  if (!view.accusation) return <p className="rounded-card border-[3px] border-ink bg-cream p-5 font-bold">This case can’t take an accusation right now.</p>;
  return <AccusationForm form={view.accusation} suspects={view.suspects} found={view.progress.found} total={view.progress.total} />;
}
