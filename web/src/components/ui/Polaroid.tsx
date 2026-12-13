import type { ReactNode } from 'react';
import { Pin } from './Pin';

/** A pinned photo: white border, caption in handwriting, tilted a touch. */
export function Polaroid({
  caption,
  children,
  tilt = 0,
  pin,
  className = '',
  captionClassName = '',
}: {
  caption: ReactNode;
  children: ReactNode;
  tilt?: number;
  pin?: string;
  className?: string;
  captionClassName?: string;
}) {
  return (
    <span className={`relative block ${className}`} style={{ rotate: `${tilt}deg` }}>
      {pin ? <Pin color={pin} className="absolute -top-4 left-1/2 z-10 -translate-x-1/2" /> : null}
      <span className="block rounded-[6px] border-[3px] border-ink bg-paper p-[6%] pb-1 shadow-[0_4px_0_var(--ink)]">
        <span className="block aspect-square overflow-hidden rounded-[4px] border-2 border-ink bg-sky">{children}</span>
        <span className={`block truncate pt-1 text-center font-hand text-[0.9375rem] leading-tight font-bold ${captionClassName}`}>{caption}</span>
      </span>
    </span>
  );
}
