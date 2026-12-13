import type { ReactNode } from 'react';
import { Pin } from './Pin';

/** A handwritten note stuck to the board. */
export function StickyNote({ children, tilt = -2, pin, className = '', color = 'bg-sticky' }: { children: ReactNode; tilt?: number; pin?: string; className?: string; color?: string }) {
  return (
    <span className={`relative block ${className}`} style={{ rotate: `${tilt}deg` }}>
      {pin ? <Pin color={pin} className="absolute -top-4 left-1/2 z-10 -translate-x-1/2" /> : null}
      <span className={`block rounded-[4px] border-[3px] border-ink p-3 font-hand text-[1.0625rem] leading-snug font-bold shadow-[0_4px_0_var(--ink)] ${color}`}>{children}</span>
    </span>
  );
}
