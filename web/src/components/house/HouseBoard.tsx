'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CaseHouse, CaseTimelineEvent, HouseRoom } from '@mystery-inc/shared';
import { RedactionBar } from '@/components/RedactionBar';
import { fromMinutes, signatureColor, toMinutes } from '@/lib/format';
import type { HouseScene } from './house-scene';

/**
 * The game board: the 3D house plus a tile for every room (the same board in 2D, for phones,
 * keyboards and screen readers). Pieces stand where the known facts put each suspect at the time
 * on the slider: their latest discovered event, else where they claim to have been.
 */
export function HouseBoard({
  house,
  timeline = [],
  newKeys = [],
  preview = false,
}: {
  house: CaseHouse;
  timeline?: CaseTimelineEvent[];
  newKeys?: string[];
  preview?: boolean;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HouseScene | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [webgl, setWebgl] = useState<'loading' | 'ready' | 'off'>('loading');

  const placed = useMemo(() => timeline.filter((t) => t.characterSlug && t.room), [timeline]);
  const times = useMemo(() => [...new Set(timeline.map((t) => toMinutes(t.time)))].sort((a, b) => a - b), [timeline]);
  const minT = times[0] ?? 19 * 60;
  const maxT = times.at(-1) ?? 23 * 60;
  const [time, setTime] = useState(maxT);
  useEffect(() => setTime(maxT), [maxT]);

  const pieces = useMemo(
    () =>
      house.pieces.map((p) => {
        const last = placed.filter((t) => t.characterSlug === p.slug && toMinutes(t.time) <= time).at(-1);
        return { slug: p.slug, name: p.name, room: last?.room ?? p.claimedRoom, color: signatureColor(p.look), because: last ?? null };
      }),
    [house.pieces, placed, time],
  );
  const momentNow = timeline.filter((t) => toMinutes(t.time) <= time).at(-1) ?? null;

  useEffect(() => {
    const el = mount.current;
    if (!el) return;
    let disposed = false;
    const probe = document.createElement('canvas');
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || !(probe.getContext('webgl2') || probe.getContext('webgl'))) {
      setWebgl('off');
      return;
    }
    import('./house-scene')
      .then(({ createHouseScene }) => {
        if (disposed) return;
        sceneRef.current = createHouseScene(el, { onSelect: setSelected, reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches });
        setWebgl('ready');
      })
      .catch(() => setWebgl('off'));
    return () => {
      disposed = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    // Canvas colours must be real values: resolve each piece's CSS variable once.
    const el = mount.current;
    if (!el || !sceneRef.current) return;
    const resolve = (v: string) => (v.startsWith('var(') ? getComputedStyle(el).getPropertyValue(v.slice(4, -1)).trim() || '#6e4f9e' : v);
    sceneRef.current.update({
      rooms: house.rooms.map((r) => ({ key: r.key, name: r.name, floor: r.floor, col: r.col, outside: r.outside, found: r.found.length, hidden: r.hidden })),
      pieces: pieces.map((p) => ({ slug: p.slug, name: p.name, room: p.room, color: resolve(p.color) })),
      selected,
    });
  }, [house.rooms, pieces, selected, webgl]);

  const room = house.rooms.find((r) => r.key === selected) ?? null;
  const fresh = new Set(newKeys);

  return (
    <section aria-labelledby="board-title" className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start">
      <div className="overflow-hidden rounded-card border-[3px] border-ink bg-cream shadow-[0_5px_0_var(--ink)]">
        <h2 id="board-title" className="sr-only">
          Harrow House board
        </h2>
        {webgl !== 'off' ? (
          <div ref={mount} className="relative h-[300px] cursor-grab bg-night active:cursor-grabbing sm:h-[400px] lg:h-[460px]">
            {webgl === 'loading' ? <p className="display absolute inset-0 grid place-items-center text-[1.25rem] text-cream">Building the house…</p> : null}
          </div>
        ) : null}

        {times.length > 1 ? (
          <div className="border-t-[3px] border-ink p-4">
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor="board-time" className="display text-[1.25rem]">
                Time of night
              </label>
              <output htmlFor="board-time" className="display rounded-chip border-[3px] border-ink bg-night-deep px-3 text-[1.375rem] text-gold tabular-nums">
                {fromMinutes(time)}
              </output>
            </div>
            <input
              id="board-time"
              type="range"
              min={minT}
              max={maxT}
              step={5}
              value={time}
              onChange={(e) => setTime(Number(e.target.value))}
              className="mt-2 h-11 w-full cursor-pointer accent-[var(--tangerine)]"
            />
            <p className="min-h-[3em] text-[0.9375rem] text-ink-soft">
              {momentNow ? (
                <>
                  <strong className="text-ink">{momentNow.time}</strong> {momentNow.description}
                </>
              ) : (
                'Slide to move everyone through the evening.'
              )}
            </p>
          </div>
        ) : null}

        <ul className="grid grid-cols-2 gap-3 border-t-[3px] border-ink p-4 sm:grid-cols-3" aria-label="Rooms">
          {house.rooms.map((r) => {
            const here = pieces.filter((p) => p.room === r.key);
            const active = r.key === selected;
            return (
              <li key={r.key}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelected(active ? null : r.key)}
                  className={`lift flex min-h-[88px] w-full cursor-pointer flex-col items-start gap-1 rounded-control border-[3px] border-ink p-3 text-left shadow-[0_3px_0_var(--ink)] ${active ? 'bg-gold' : 'bg-paper'}`}
                >
                  <span className="display text-[1.125rem] leading-tight">{r.name}</span>
                  <span className="text-[0.875rem] font-bold">
                    {r.found.length} found, {r.hidden ? `${r.hidden} to find` : 'nothing left'}
                  </span>
                  {here.length ? (
                    <span className="mt-auto flex flex-wrap gap-1">
                      {here.map((p) => (
                        <span key={p.slug} className="rounded-chip border-2 border-ink bg-paper px-2 text-[0.8125rem] font-extrabold" style={{ borderLeft: `10px solid ${p.color}` }}>
                          {p.name}
                        </span>
                      ))}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <RoomPanel room={room} fresh={fresh} preview={preview} pieces={pieces.filter((p) => p.room === room?.key)} />
    </section>
  );
}

function RoomPanel({
  room,
  fresh,
  preview,
  pieces,
}: {
  room: HouseRoom | null;
  fresh: Set<string>;
  preview: boolean;
  pieces: { slug: string; name: string; color: string; because: CaseTimelineEvent | null }[];
}) {
  if (!room) {
    return (
      <div className="rounded-card border-[3px] border-ink bg-cream p-5 shadow-[0_5px_0_var(--ink)] sm:p-6">
        <h2 className="text-[1.75rem]">Pick a room</h2>
        <p className="mt-3">
          Gold discs are clues you have found. Black blocks are clues still hidden there. Call the line and ask the right person about a room to turn its blocks
          over.
        </p>
        {!preview ? <p className="mt-3 text-ink-soft">Slide the time of night to see where everyone was. When two stories put people in the same room, look closer.</p> : null}
      </div>
    );
  }
  return (
    <div key={room.key} className="pop-in rounded-card border-[3px] border-ink bg-cream p-5 shadow-[0_5px_0_var(--ink)] sm:p-6" aria-live="polite">
      <h2 className="text-[1.75rem]">{room.name}</h2>
      <p className="mt-2 text-ink-soft">{room.blurb}</p>
      {pieces.length ? (
        <p className="mt-3">
          Here now:{' '}
          {pieces.map((p, i) => (
            <span key={p.slug}>
              {i ? ', ' : ''}
              <strong>{p.name}</strong>
              {p.because ? ` (${p.because.time})` : ' (says so)'}
            </span>
          ))}
        </p>
      ) : null}
      {room.found.length ? (
        <ul className="mt-5 grid gap-3">
          {room.found.map((c) => (
            <li key={c.key} className={`rounded-control border-[3px] border-ink bg-paper p-3 ${fresh.has(c.key) ? 'pop-in' : ''}`}>
              <p className={c.kind === 'statement' ? 'font-hand text-[1.125rem] font-bold' : 'font-extrabold'}>{c.kind === 'statement' ? `“${c.title}”` : c.title}</p>
              <p className="mt-1 text-[0.875rem] text-ink-soft">
                {c.kind === 'statement' ? `${c.by}, in their own words` : 'Evidence'}
                {fresh.has(c.key) ? ', new' : ''}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
      {room.hidden ? (
        <div className="mt-5">
          <p className="font-extrabold">
            {room.hidden} still hidden here
          </p>
          <div className="mt-2 grid gap-2">
            {Array.from({ length: room.hidden }, (_, i) => (
              <RedactionBar key={i} lengthHint={18 + ((i * 7) % 20)} />
            ))}
          </div>
          <p className="mt-3 text-[0.9375rem] text-ink-soft">Ask whoever was near the {room.name.replace(/^the /i, '').toLowerCase()} on a call.</p>
        </div>
      ) : (
        <p className="mt-5 font-extrabold">Nothing left to find here.</p>
      )}
    </div>
  );
}
