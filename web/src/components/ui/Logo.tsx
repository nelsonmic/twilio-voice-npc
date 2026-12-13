import Link from 'next/link';

/** "Mystery Inc." in comic lettering with the magnifying glass. */
export function Logo({ size = 'md', href = '/' }: { size?: 'md' | 'lg'; href?: string | null }) {
  const big = size === 'lg';
  const mark = (
    <span className={`relative inline-flex items-end leading-[0.85] ${big ? 'text-[3.5rem] sm:text-[5rem] lg:text-[6rem]' : 'text-[1.75rem] sm:text-[2rem]'}`}>
      <span className="lettering display -rotate-3 text-gold">
        Mystery
        <br />
        <span className="ml-[0.6em]">Inc.</span>
      </span>
      <svg aria-hidden viewBox="0 0 40 40" className="-ml-[0.25em] mb-[0.9em] h-[0.9em] w-[0.9em]">
        <path d="M25 25 L36 36" stroke="var(--ink)" strokeWidth="9" strokeLinecap="round" />
        <path d="M25 25 L36 36" stroke="var(--tangerine)" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="16" cy="16" r="12.5" fill="var(--sky)" stroke="var(--ink)" strokeWidth="4" />
        <path d="M10 12 Q13 8 18 8.5" stroke="var(--paper)" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
    </span>
  );
  if (!href) return <span aria-label="Mystery Inc.">{mark}</span>;
  return (
    <Link href={href} aria-label="Mystery Inc., home" className="inline-block rounded-control">
      {mark}
    </Link>
  );
}
