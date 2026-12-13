import Link from 'next/link';
import { HouseSketch } from './HouseSketch';

/** The little map in the corner that opens the 3D house. */
export function MapCard({ hidden }: { hidden: number }) {
  return (
    <Link href="/case/map" className="lift group block rotate-2 rounded-card border-[3px] border-ink bg-gold p-2 shadow-[0_5px_0_var(--ink)]">
      <HouseSketch className="block aspect-[16/9] w-full rounded-[12px] border-[3px] border-ink" />
      <span className="mt-2 flex items-center justify-between gap-2 px-1">
        <span className="display text-[1.25rem]">House map</span>
        <span className="text-[0.875rem] font-extrabold">{hidden ? `${hidden} to find` : 'All found'}</span>
      </span>
    </Link>
  );
}
