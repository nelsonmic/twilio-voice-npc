import type { Metadata } from 'next';
import { CaseCodeForm } from '@/components/CaseCodeForm';
import { CallBar } from '@/components/CallBar';
import { Backdrop } from '@/components/ui/Backdrop';
import { Logo } from '@/components/ui/Logo';
import { Panel } from '@/components/ui/Panel';
import { StickyNote } from '@/components/ui/StickyNote';
import { publicEnv } from '@/config/env';

export const metadata: Metadata = { title: 'Open your case' };

const REASONS: Record<string, string> = {
  expired: 'That case file has closed on this device. Enter the code to open it again.',
  link: 'That link has expired. Enter the code from your last call instead.',
  down: 'The case server did not answer. Try the code below, or come back in a minute.',
};

export default async function EnterPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { reason } = await searchParams;
  const note = reason ? REASONS[reason] : null;
  return (
    <main className="mx-auto max-w-[1200px] px-4 py-6 sm:px-8 lg:py-12">
      <Backdrop />
      <Logo />
      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start">
        <Panel title="Your case code" titleId="enter-title" bodyClassName="p-5 pt-10 sm:p-8 sm:pt-11">
          <h1 className="sr-only">Open your case</h1>
          {note ? <p className="mb-5 rounded-control border-[3px] border-ink bg-sticky p-3 font-bold">{note}</p> : null}
          <CaseCodeForm />
        </Panel>
        <div className="grid gap-6 lg:pt-6">
          <StickyNote tilt={2} pin="var(--coral)">
            <strong className="display block text-[1.375rem] font-normal">No code yet?</strong>
            Every case starts with a call. The inspector reads you a four-character code on your first call, and again whenever you ask.
          </StickyNote>
          <CallBar phoneNumber={publicEnv.phoneNumber} label="Call to start" />
        </div>
      </div>
    </main>
  );
}
