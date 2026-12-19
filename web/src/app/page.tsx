import Link from 'next/link';
import type { StoryPreview } from '@mystery-inc/shared';
import { CallBar } from '@/components/CallBar';
import { LivePortrait } from '@/components/toon/LivePortrait';
import { Portrait } from '@/components/toon/Portrait';
import { Backdrop } from '@/components/ui/Backdrop';
import { Logo } from '@/components/ui/Logo';
import { Pin } from '@/components/ui/Pin';
import { StickyNote } from '@/components/ui/StickyNote';
import { publicEnv } from '@/config/env';
import { fetchStoryPreview } from '@/lib/api';
import { caseToken } from '@/lib/case-session';
import { signatureColor } from '@/lib/format';

export const dynamic = 'force-dynamic';

async function loadPreview(): Promise<StoryPreview | null> {
  try {
    return await fetchStoryPreview();
  } catch {
    return null;
  }
}

export default async function LandingPage() {
  const [preview, token] = await Promise.all([loadPreview(), caseToken()]);
  const phone = publicEnv.phoneNumber;
  const hostShort = preview?.host.name.split(' ').at(-1) ?? 'the inspector';
  return (
    <main className="mx-auto max-w-[1440px] px-4 pt-6 pb-28 sm:px-8 lg:pt-10 lg:pb-20">
      <Backdrop />
      <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center">
        <div>
          <h1>
            <Logo size="lg" href={null} />
          </h1>
          <p className="mt-6 max-w-xl text-[1.25rem] leading-snug font-bold text-cream sm:text-[1.5rem]">
            A murder mystery you play by phone. Call the inspector. Gather evidence by talking to suspects, catch them in a lie and catch the killer.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <CallBar phoneNumber={phone} label="Call to start" />
            <Link href={token ? '/case' : '/enter'} className="btn bg-cream">
              {token ? 'Back to your case' : 'I have a case code'}
            </Link>
          </div>
        </div>

        {preview ? (
          <div className="grid grid-cols-[7rem_minmax(0,1fr)] items-end gap-2 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <LivePortrait look={preview.host.look} name={preview.host.name} expression="smile" cue="hello" className="relative z-10 -mb-1 aspect-[200/222] w-full" />
            <div className="relative mt-6">
              <p className="display absolute -top-5 left-4 z-10 rounded-control border-[3px] border-ink bg-gold px-4 py-0.5 text-[1.25rem] shadow-[0_3px_0_var(--ink)] sm:text-[1.5rem]">
                {preview.hostName}
              </p>
              <div className="rounded-card border-[3px] border-ink bg-cream px-4 pt-7 pb-4 shadow-[0_5px_0_var(--ink)] sm:px-6">
                <p className="text-[1.0625rem] leading-snug font-bold sm:text-[1.3125rem]">
                  {preview.victim ? `${preview.victim} is dead, and three people were in the house that night. ` : 'Someone is dead, and three people were in the house that night. '}
                  Call me and I’ll put you through to any of them.
                </p>
                <p className="mt-2 text-[0.875rem] text-ink-soft">{preview.host.role}</p>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      {preview ? (
        <>
          {preview.story ? (
            <section aria-labelledby="story-title" className="mt-16">
              <h2 id="story-title" className="lettering display text-[2rem] text-gold sm:text-[2.75rem]">
                {preview.title}
              </h2>
              <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-10">
                <div className="rounded-card border-[3px] border-ink bg-cream p-5 shadow-[0_5px_0_var(--ink)] sm:p-6">
                  <h3 className="text-[1.75rem]">
                    {preview.story.victimName}, {preview.story.victimAge}
                  </h3>
                  <p className="mt-2 text-[1.125rem] leading-snug font-bold">{preview.story.victimDescription}</p>
                  <p className="mt-4 text-ink-soft">
                    {preview.story.date}, {preview.story.location}.
                  </p>
                </div>
                <div className="grid max-w-[65ch] gap-4 text-[1.125rem] leading-relaxed font-bold text-cream">
                  {preview.story.background.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                  <p>{preview.summary}</p>
                </div>
              </div>
            </section>
          ) : null}

          <section aria-labelledby="suspects-title" className="mt-16">
            <h2 id="suspects-title" className="lettering display text-[2rem] text-gold sm:text-[2.75rem]">
              Suspects
            </h2>
            <ul className="mt-8 grid gap-10 md:grid-cols-3 md:gap-6">
              {preview.suspects.map((s, i) => (
                <li key={s.slug} className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-start gap-4 md:grid-cols-1">
                  <div className="relative" style={{ rotate: `${[-3, 2, -1][i % 3]}deg` }}>
                    <Pin color={signatureColor(s.look)} className="absolute -top-4 left-1/2 z-10 -translate-x-1/2" />
                    <div className="rounded-[8px] border-[3px] border-ink bg-paper p-2 pb-1 shadow-[0_5px_0_var(--ink)] md:p-3">
                      <div className="aspect-square overflow-hidden rounded-[6px] border-[3px] border-ink" style={{ background: signatureColor(s.look) }}>
                        <Portrait look={s.look} name={s.name} decorative className="h-[115%] w-full" />
                      </div>
                      <p className="pt-1 text-center font-hand text-[1.0625rem] font-bold md:text-[1.25rem]">{s.shortName}</p>
                    </div>
                  </div>
                  <div className="rounded-card border-[3px] border-ink bg-cream p-4 shadow-[0_4px_0_var(--ink)]">
                    <h3 className="text-[1.375rem]">{s.name}</h3>
                    <p className="font-bold text-ink-soft">{s.role}</p>
                    <p className="mt-2 font-hand text-[1.125rem] leading-snug font-bold">“{s.initialStatement}”</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="how-title" className="mt-16">
            <h2 id="how-title" className="lettering display text-[2rem] text-gold sm:text-[2.75rem]">
              How a case plays
            </h2>
            <div className="mt-8 grid gap-8 md:grid-cols-3">
              <StickyNote tilt={-2} pin="var(--coral)">
                <strong className="display block text-[1.375rem] font-normal">Call the line</strong>
                {hostShort === 'the inspector' ? 'The inspector' : `Inspector ${hostShort}`} picks up, tells you what happened and puts you through to whoever you ask for.
              </StickyNote>
              <StickyNote tilt={1.5} pin="var(--teal)" color="bg-mint">
                <strong className="display block text-[1.375rem] font-normal">Question the suspects</strong>
                Each suspect leaves details out of their first statement. Those show as blacked-out lines in your case file. Ask direct questions, then follow up on the answer. For example, ask Margaret “Where were you after dinner?”, then “Did you see anyone?”
              </StickyNote>
              <StickyNote tilt={-1} pin="var(--purple)" color="bg-sky">
                <strong className="display block text-[1.375rem] font-normal">Name the killer</strong>
                When you know who did it, tell the inspector on a call. They ask why, how and when, then tell you if you were right and your score. You only get one try.
              </StickyNote>
            </div>
          </section>
        </>
      ) : (
        <p className="mt-12 max-w-xl rounded-card border-[3px] border-ink bg-cream p-5 font-bold shadow-[0_5px_0_var(--ink)]">
          The case file is being prepared. Call the line to start, and the board will be here when you come back.
        </p>
      )}
    </main>
  );
}
