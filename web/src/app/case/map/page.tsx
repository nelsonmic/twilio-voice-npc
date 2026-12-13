import type { Metadata } from 'next';
import { CaseBoard } from '@/components/house/CaseBoard';
import { loadCase } from '@/lib/case-session';

export const metadata: Metadata = { title: 'House map' };

export default async function MapPage() {
  const { view } = await loadCase();
  return (
    <div className="grid gap-4">
      <h2 className="lettering display text-[2rem] text-gold sm:text-[2.5rem]">Harrow House</h2>
      <CaseBoard view={view} />
    </div>
  );
}
