'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Clock3, Gavel, Map, NotebookPen, Pin, Users } from 'lucide-react';

const TABS = [
  { href: '/case', label: 'Board', Icon: Pin },
  { href: '/case/map', label: 'House map', Icon: Map },
  { href: '/case/suspects', label: 'Suspects', Icon: Users },
  { href: '/case/timeline', label: 'Timeline', Icon: Clock3 },
  { href: '/case/calls', label: 'Calls', Icon: NotebookPen },
];

/** The places in the case file. The current one is gold; on phones the row scrolls sideways. */
export function CaseNav({ closed }: { closed: boolean }) {
  const path = usePathname();
  const tabs = [...TABS, { href: '/case/accusation', label: closed ? 'Verdict' : 'Accuse', Icon: Gavel }];
  return (
    <nav aria-label="Case file" className="no-scrollbar -mx-4 overflow-x-auto px-4 pt-1 pb-2 sm:mx-0 sm:px-0">
      <ul className="flex gap-2.5">
        {tabs.map(({ href, label, Icon }) => {
          const current = href === '/case' ? path === '/case' : path.startsWith(href);
          return (
            <li key={href} className="shrink-0">
              <Link href={href} aria-current={current ? 'page' : undefined} className={`btn min-h-11 px-4 text-[1.0625rem] ${current ? 'bg-gold' : 'bg-cream'}`}>
                <Icon aria-hidden size={18} strokeWidth={2.75} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
