import { Phone } from 'lucide-react';

/**
 * Call the line: the main action. Inline by default; `dock` pins it to the bottom of the screen on
 * phones (one handed, mid case) and leaves it inline from 1024px.
 */
export function CallBar({ phoneNumber, dock = false, label = 'Call the line' }: { phoneNumber: string | undefined | null; dock?: boolean; label?: string }) {
  if (!phoneNumber) return null;
  const button = (
    <a href={`tel:${phoneNumber}`} className="btn w-full bg-gold sm:w-auto">
      <Phone aria-hidden size={22} strokeWidth={2.75} />
      <span>{label}</span>
      <span className="font-sans text-[1rem] font-extrabold tabular-nums">{phoneNumber}</span>
    </a>
  );
  if (!dock) return button;
  return (
    <>
      <div className="hidden lg:block">{button}</div>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t-[3px] border-ink bg-night-deep px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden">{button}</div>
    </>
  );
}
