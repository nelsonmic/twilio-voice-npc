'use client';

import { useEffect, useRef } from 'react';
import { TITLE_SHAPES } from './title-shapes';

// The sequence plays by itself once per page load (PRD 21.13); after that only the player replays it.
let autoPlayed = false;

const MORPH = 0.4; // seconds per morph
const HOLD = 0.3; // seconds each shape stays readable
const EASE = 'power3.inOut'; // no bounce, no overshoot

/**
 * Landing title. The full stop is an SVG dot that morphs into a magnifying glass, a telephone
 * handset and a redaction bar, then settles back into place (PRD 21.13). It plays once on load and
 * replays when the player hovers or taps the title, or scrolls the title back into view. A replay
 * never interrupts a run in progress. Screen readers get the plain text; with reduced motion, or
 * if GSAP fails to load, the static dot stays and nothing replays.
 */
export function MorphingTitle({ className, animate = true }: { className?: string; animate?: boolean }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const pathRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const title = titleRef.current;
    if (!title) return;

    let cancelled = false;
    let timeline: gsap.core.Timeline | undefined;
    let observer: IntersectionObserver | undefined;

    const play = () => {
      if (timeline && !timeline.isActive()) timeline.restart();
    };
    const onPointerEnter = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') play(); // touch gets the tap below, not a second trigger
    };

    (async () => {
      try {
        const [{ gsap }, { MorphSVGPlugin }] = await Promise.all([import('gsap'), import('gsap/MorphSVGPlugin')]);
        await document.fonts.ready;
        const path = pathRef.current;
        if (cancelled || !path) return;

        gsap.registerPlugin(MorphSVGPlugin);
        timeline = gsap
          .timeline({ paused: true })
          .to(path, { morphSVG: TITLE_SHAPES.glass, duration: MORPH, ease: EASE })
          .to(path, { morphSVG: TITLE_SHAPES.handset, duration: MORPH, ease: EASE }, `+=${HOLD}`)
          .to(path, { morphSVG: TITLE_SHAPES.bar, duration: MORPH, ease: EASE }, `+=${HOLD}`)
          .to(path, { morphSVG: TITLE_SHAPES.dot, duration: MORPH + 0.05, ease: EASE }, `+=${HOLD}`);

        title.addEventListener('pointerenter', onPointerEnter);
        title.addEventListener('click', play);

        // Replay when the title comes back into view after being scrolled away.
        let wasOut = false;
        observer = new IntersectionObserver(
          ([entry]) => {
            if (!entry.isIntersecting) wasOut = true;
            else if (wasOut) {
              wasOut = false;
              play();
            }
          },
          { threshold: 0.6 },
        );
        observer.observe(title);

        if (!autoPlayed) {
          autoPlayed = true;
          gsap.delayedCall(0.4, play);
        }
      } catch {
        // GSAP didn't load: the static dot is already in place.
      }
    })();

    return () => {
      cancelled = true;
      observer?.disconnect();
      title.removeEventListener('pointerenter', onPointerEnter);
      title.removeEventListener('click', play);
      timeline?.kill();
      pathRef.current?.setAttribute('d', TITLE_SHAPES.dot);
    };
  }, [animate]);

  return (
    <h1 ref={titleRef} className={className} style={{ fontVariationSettings: '"wdth" 70' }}>
      <span className="sr-only">Mystery Inc.</span>
      <span aria-hidden="true">
        Mystery Inc
        <svg
          viewBox="0 0 100 100"
          className="ml-[0.03em] inline-block h-[0.2em] w-[0.2em] overflow-visible align-baseline"
          focusable="false"
        >
          <path ref={pathRef} d={TITLE_SHAPES.dot} fill="currentColor" />
        </svg>
      </span>
    </h1>
  );
}
