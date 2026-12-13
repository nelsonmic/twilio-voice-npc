/** A push pin. Colour by job: coral for suspects, blue for places, gold for evidence, teal for notes. */
export function Pin({ color = 'var(--coral)', className = '' }: { color?: string; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 28 34" className={`pin-drop h-8 w-7 ${className}`}>
      <path d="M14 20 L14 33" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="14" cy="20" rx="9" ry="4" fill={color} stroke="var(--ink)" strokeWidth="2.5" />
      <rect x="9" y="8" width="10" height="12" rx="2" fill={color} stroke="var(--ink)" strokeWidth="2.5" />
      <circle cx="14" cy="9" r="8" fill={color} stroke="var(--ink)" strokeWidth="2.5" />
      <circle cx="11" cy="6.5" r="2.2" fill="var(--paper)" />
    </svg>
  );
}
