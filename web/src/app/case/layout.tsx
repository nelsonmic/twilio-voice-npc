import { Search } from 'lucide-react';
import { leaveCase } from '@/app/actions';
import { CallBar } from '@/components/CallBar';
import { BackToCase } from '@/components/case/BackToCase';
import { LiveRefresh } from '@/components/LiveRefresh';
import { Backdrop } from '@/components/ui/Backdrop';
import { Logo } from '@/components/ui/Logo';
import { publicEnv } from '@/config/env';
import { loadCase } from '@/lib/case-session';
import { formatCaseCode } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function CaseLayout({ children }: { children: React.ReactNode }) {
  const { view } = await loadCase();
  const closed = view.result !== null;
  const phone = view.phoneNumber ?? publicEnv.phoneNumber;
  return (
    <div className="min-h-dvh pb-28 lg:pb-12">
      <Backdrop />
      {closed ? null : <LiveRefresh />}
      <header className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-8 lg:pt-6">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <Logo />
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex min-h-11 items-center gap-2 rounded-chip border-[3px] border-ink bg-night-deep px-4 text-cream">
              <Search aria-hidden size={18} strokeWidth={3} className="text-gold" />
              <span>
                <strong className="text-gold">{view.progress.found}</strong> of {view.progress.total} clues
              </span>
            </p>
            <p className="flex min-h-11 items-center gap-2 rounded-chip border-[3px] border-ink bg-cream px-4">
              <span className="text-ink-soft">Case code</span>
              <strong className="display text-[1.25rem] tracking-wider">{formatCaseCode(view.caseCode)}</strong>
            </p>
            {closed ? null : <CallBar phoneNumber={phone} dock />}
          </div>
        </div>
        <h1 className="sr-only">{view.title}</h1>
        <div className="mt-4 empty:hidden">
          <BackToCase />
        </div>
      </header>

      <main className="mx-auto mt-4 max-w-[1440px] px-4 sm:px-8 lg:mt-6">{children}</main>

      <footer className="mx-auto mt-12 flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 text-cream sm:px-8">
        <p>Your case stays open on this device. The inspector keeps the file for a week. To begin a new case, call and ask the inspector to start over.</p>
        <form action={leaveCase}>
          <button type="submit" className="btn min-h-11 bg-cream text-[1rem]">
            Leave this case
          </button>
        </form>
      </footer>
    </div>
  );
}
