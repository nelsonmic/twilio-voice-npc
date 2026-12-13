import { isRedacted, type Revealable } from '@mystery-inc/shared';

/**
 * The redaction bar (PRD 21.6): an ink block the rough width of text not found yet. The text itself
 * never reaches the browser; only a length hint does.
 */
export function RedactionBar({ lengthHint, className = '' }: { lengthHint: number; className?: string }) {
  const ch = Math.min(Math.max(Math.round(lengthHint * 0.8), 6), 40);
  return (
    <span
      role="img"
      aria-label="Redacted, not found yet"
      className={`inline-block h-[1em] max-w-full rounded-[5px] bg-redaction align-[-0.12em] select-none ${className}`}
      style={{ width: `${ch}ch` }}
    />
  );
}

/** Shows the text when found (lifting the bar off it if it is new), else a bar. */
export function RevealableText({ value, isNew = false, className = '' }: { value: Revealable<string>; isNew?: boolean; className?: string }) {
  if (isRedacted(value)) return <RedactionBar lengthHint={value.lengthHint} className={className} />;
  return <span className={`${isNew ? 'revealed' : ''} ${className}`}>{value}</span>;
}
