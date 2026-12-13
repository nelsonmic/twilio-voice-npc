import type { VerificationStatus } from '@mystery-inc/shared';

const LABEL: Record<VerificationStatus, string> = {
  confirmed: 'Confirmed',
  reported: 'Someone says so',
  disputed: 'Disputed',
  unknown: 'Not checked',
};

const TONE: Record<VerificationStatus, string> = {
  confirmed: 'bg-mint',
  reported: 'bg-sticky',
  disputed: 'bg-coral',
  unknown: 'bg-paper',
};

/** How sure the file is about a fact: a word on a coloured chip, never colour alone. */
export function Stamp({ status }: { status: VerificationStatus }) {
  return <span className={`inline-flex items-center rounded-chip border-2 border-ink px-2.5 text-[0.8125rem] font-extrabold text-ink ${TONE[status]}`}>{LABEL[status]}</span>;
}
