import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import type { CharacterLook } from '@mystery-inc/shared';
import { Portrait } from '@/components/toon/Portrait';
import { ApiError, fetchTranscript } from '@/lib/api';
import { loadCase } from '@/lib/case-session';
import { formatDateTime, formatDuration, formatTime, ordinal } from '@/lib/format';

export const metadata: Metadata = { title: 'Transcript' };

export default async function TranscriptPage({ params }: { params: Promise<{ callId: string }> }) {
  const { callId } = await params;
  const { token, view } = await loadCase();
  const transcript = await fetchTranscript(token, callId).catch((err) => {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  });
  const people = [...view.suspects, view.host];
  const looks = new Map<string, CharacterLook | null>(people.flatMap((p) => [[p.name, p.look] as const, [p.shortName, p.look] as const]));
  const lookFor = (name: string) => looks.get(name) ?? null;
  const { call, lines } = transcript;
  return (
    <article aria-labelledby="t-title" className="mx-auto grid max-w-[56rem] gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="t-title" className="lettering display text-[2rem] text-gold sm:text-[2.5rem]">
          {ordinal(call.number)} call
        </h2>
        <Link href="/case/calls" className="btn min-h-11 bg-cream text-[1rem]">
          <ArrowLeft aria-hidden size={18} strokeWidth={3} />
          All calls
        </Link>
      </div>
      <p className="-mt-3 font-bold text-cream">
        {formatDateTime(call.startedAt)}, {formatDuration(call.durationSeconds)}
      </p>
      <ol className="grid gap-5">
        {lines.map((l, i) => {
          const you = l.speaker === 'player';
          if (l.speaker === 'system') {
            return (
              <li key={i} className="text-center font-hand text-[1.0625rem] font-bold text-cream">
                {l.content}
              </li>
            );
          }
          return (
            <li key={i} className={`flex items-end gap-3 ${you ? 'flex-row-reverse' : ''}`}>
              {you ? null : (
                <span className="size-16 shrink-0 overflow-hidden rounded-full border-[3px] border-ink bg-sky sm:size-20">
                  <Portrait look={lookFor(l.name)} name={l.name} decorative className="mt-2 h-[135%] w-full" />
                </span>
              )}
              <div className={`relative max-w-[82%] rounded-card border-[3px] border-ink p-3 shadow-[0_4px_0_var(--ink)] sm:p-4 ${you ? 'bg-sky' : 'bg-cream'}`}>
                <p className="display text-[1.0625rem]">
                  {you ? 'You' : l.name} <span className="font-sans text-[0.8125rem] font-bold text-ink-soft">{formatTime(l.at)}</span>
                </p>
                <p className="mt-1 font-bold">
                  {l.content}
                  {l.interrupted ? <span className="font-normal text-ink-soft"> (cut off)</span> : null}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      {!lines.length ? <p className="font-bold text-cream">Nothing was said on this call.</p> : null}
    </article>
  );
}
