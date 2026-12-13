/** Harrow House at night, drawn flat with ink outlines: the location photo on the board. */
export function HouseSketch({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 120 120" className={className} preserveAspectRatio="xMidYMid slice">
      <rect width="120" height="120" fill="var(--night)" />
      <circle cx="96" cy="22" r="11" fill="var(--lamp)" stroke="var(--ink)" strokeWidth="3" />
      <rect x="0" y="96" width="120" height="24" fill="var(--leaf)" stroke="var(--ink)" strokeWidth="3" />
      <path d="M20 56 L60 26 L100 56 Z" fill="var(--red-ink)" stroke="var(--ink)" strokeWidth="3.5" strokeLinejoin="round" />
      <rect x="26" y="54" width="68" height="44" fill="var(--cream)" stroke="var(--ink)" strokeWidth="3.5" />
      <rect x="76" y="30" width="9" height="16" fill="var(--frame)" stroke="var(--ink)" strokeWidth="3" />
      <rect x="33" y="62" width="14" height="12" fill="var(--lamp)" stroke="var(--ink)" strokeWidth="3" />
      <rect x="73" y="62" width="14" height="12" fill="var(--night-deep)" stroke="var(--ink)" strokeWidth="3" />
      <rect x="53" y="74" width="14" height="24" fill="var(--purple)" stroke="var(--ink)" strokeWidth="3" />
      <rect x="33" y="80" width="14" height="10" fill="var(--lamp)" stroke="var(--ink)" strokeWidth="3" />
      <rect x="73" y="80" width="14" height="10" fill="var(--lamp)" stroke="var(--ink)" strokeWidth="3" />
    </svg>
  );
}
