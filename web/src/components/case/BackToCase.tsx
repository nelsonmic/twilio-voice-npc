'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

/** On any page inside the case file, the one way back to the case page. */
export function BackToCase() {
  const path = usePathname();
  if (path === '/case') return null;
  return (
    <Link href="/case" className="btn min-h-11 bg-cream px-4 text-[1.0625rem]">
      <ArrowLeft aria-hidden size={20} strokeWidth={3} />
      Back to the case
    </Link>
  );
}
