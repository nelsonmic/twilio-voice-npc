import type { FoundIn } from '@mystery-inc/shared';

const ORD = ['th', 'st', 'nd', 'rd'];
export const ordinal = (n: number) => `${n}${ORD[(n % 100 >= 11 && n % 100 <= 13) || n % 10 > 3 ? 0 : n % 10]}`;

/** "Margaret, 2nd call", "Briefing", "Inspector, 1st call". */
export function formatFoundIn(found: FoundIn | null, fallback = 'Briefing'): string {
  if (!found) return fallback;
  const who = found.by ?? 'On a call';
  return found.callNumber ? `${who}, ${ordinal(found.callNumber)} call` : who;
}

/** "K7M Q2P": two groups of three, easier to read back. */
export const formatCaseCode = (code: string) => (code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code);

export function formatDuration(seconds: number | null): string {
  if (seconds === null) return 'Length not in yet';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m ? `${m} min ${s.toString().padStart(2, '0')} s` : `${s} s`;
}

/** Every time on the site reads "9:50 PM", like the story. */
const upperMeridiem = (text: string) => text.replace(/\b(am|pm)\b/g, (m) => m.toUpperCase());

export function formatDateTime(iso: string): string {
  return upperMeridiem(new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso)));
}

export function formatTime(iso: string): string {
  return upperMeridiem(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true }).format(new Date(iso)));
}

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

/** "21:50" -> minutes after midnight. */
export const toMinutes = (time: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(time);
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
};
/** "21:50" -> "9:50 PM". Story data keeps 24-hour times for sorting; people read this. */
export const clock12 = (time: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!m) return time;
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`;
};
export const fromMinutes = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** A character's signature colour (their outfit), for pawns and pins. Falls back to purple. */
export const signatureColor = (look: { outfitColor: string } | null | undefined) => look?.outfitColor ?? 'var(--purple)';

/** How a line should look on the speaker's face. */
export function expressionFor(type: 'alibi' | 'sighting' | 'admission' | 'claim' | 'initial' | 'host'): import('@/lib/toon/draw').Expression {
  switch (type) {
    case 'sighting':
      return 'suspicious';
    case 'admission':
      return 'worried';
    case 'claim':
      return 'thinking';
    case 'host':
      return 'smile';
    default:
      return 'neutral';
  }
}
