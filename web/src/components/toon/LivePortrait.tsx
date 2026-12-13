'use client';

import type { CharacterLook } from '@mystery-inc/shared';
import { useEffect, useRef, useState } from 'react';
import type { Expression } from '@/lib/toon/draw';
import { Portrait } from './Portrait';

/**
 * The speaking character in the dialogue box, rendered with three.js: the cartoon drawing sits on
 * a plane under an orthographic camera, blinks now and then, and gives a small nod when a new line
 * arrives. Rendering is on demand (only while blinking or nodding) and stops while the tab is
 * hidden. Reduced motion, no WebGL or data saving: the still portrait instead.
 */
export function LivePortrait({ look, name, expression, cue, className = '' }: { look: CharacterLook | null; name: string; expression: Expression; cue: string; className?: string }) {
  const mount = useRef<HTMLDivElement>(null);
  const stage = useRef<import('@/lib/toon/stage').ToonStage | null>(null);
  const [mode, setMode] = useState<'still' | 'live'>('still');

  useEffect(() => {
    const el = mount.current;
    if (!el || !look) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const probe = document.createElement('canvas');
    if (reduce || saveData || !(probe.getContext('webgl2') || probe.getContext('webgl'))) return;
    let cancelled = false;
    import('@/lib/toon/stage')
      .then(({ createToonStage }) => {
        if (cancelled) return;
        stage.current = createToonStage(el);
        setMode('live');
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      stage.current?.dispose();
      stage.current = null;
    };
  }, [look]);

  useEffect(() => {
    if (mode === 'live' && look) stage.current?.show(look, expression, cue);
  }, [mode, look, expression, cue]);

  return (
    <div className={`relative ${className}`}>
      <Portrait look={look} name={name} expression={expression} className={`h-full w-full ${mode === 'live' ? 'invisible' : ''}`} />
      <div ref={mount} aria-hidden className="absolute inset-0" />
      {mode === 'live' ? <span className="sr-only">{name}</span> : null}
    </div>
  );
}
