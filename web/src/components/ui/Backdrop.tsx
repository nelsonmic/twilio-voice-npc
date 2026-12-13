/**
 * The detective's office after dark, drawn flat behind every screen: a window with the moon,
 * a hanging lamp throwing a flat cone of light, shelves and a plant. Decorative and fixed.
 */
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-night">
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
        <rect width="1440" height="900" fill="var(--night)" />
        {/* wallpaper stripes */}
        {Array.from({ length: 19 }, (_, i) => (
          <rect key={i} x={i * 80} y="0" width="34" height="900" fill="var(--night-deep)" opacity="0.35" />
        ))}
        {/* window and moon */}
        <rect x="1110" y="90" width="250" height="300" rx="10" fill="var(--night-deep)" stroke="var(--ink)" strokeWidth="8" />
        <circle cx="1260" cy="180" r="48" fill="var(--lamp)" stroke="var(--ink)" strokeWidth="6" />
        <path d="M1235 330 L1235 250 L1265 250 L1265 210 L1300 210 L1300 330 Z" fill="var(--ink)" opacity="0.7" />
        <path d="M1150 330 L1150 280 L1190 280 L1190 330 Z" fill="var(--ink)" opacity="0.7" />
        <path d="M1235 90 L1235 390 M1110 240 L1360 240" stroke="var(--ink)" strokeWidth="8" />
        {/* shelves */}
        <rect x="60" y="210" width="260" height="16" fill="var(--frame)" stroke="var(--ink)" strokeWidth="5" />
        <rect x="80" y="150" width="26" height="60" fill="var(--purple)" stroke="var(--ink)" strokeWidth="4" />
        <rect x="108" y="160" width="22" height="50" fill="var(--teal-ink)" stroke="var(--ink)" strokeWidth="4" />
        <rect x="132" y="140" width="28" height="70" fill="var(--red-ink)" stroke="var(--ink)" strokeWidth="4" />
        <rect x="200" y="176" width="70" height="34" rx="4" fill="var(--tangerine)" stroke="var(--ink)" strokeWidth="4" />
        <rect x="60" y="410" width="260" height="16" fill="var(--frame)" stroke="var(--ink)" strokeWidth="5" />
        <rect x="90" y="350" width="80" height="60" rx="6" fill="var(--cream)" stroke="var(--ink)" strokeWidth="4" />
        {/* plant */}
        <path d="M230 410 L250 352 L290 352 L310 410 Z" fill="var(--tangerine)" stroke="var(--ink)" strokeWidth="5" />
        <path d="M270 352 C 240 300 210 300 200 270 C 240 280 262 310 270 352 Z" fill="var(--leaf)" stroke="var(--ink)" strokeWidth="5" />
        <path d="M270 352 C 300 290 330 290 344 262 C 300 270 278 310 270 352 Z" fill="var(--leaf)" stroke="var(--ink)" strokeWidth="5" />
        <path d="M270 352 C 268 290 270 260 280 230 C 290 270 282 320 270 352 Z" fill="var(--lime)" stroke="var(--ink)" strokeWidth="5" />
        {/* lamp and its flat cone of light */}
        <path d="M640 0 L640 40" stroke="var(--ink)" strokeWidth="8" />
        <path d="M600 90 L470 900 L970 900 L840 90 Z" fill="var(--lamp)" opacity="0.08" />
        <path d="M560 92 Q720 0 880 92 Z" fill="var(--ink)" />
        <path d="M600 92 L840 92 L800 104 L640 104 Z" fill="var(--lamp)" stroke="var(--ink)" strokeWidth="5" />
        {/* desk edge */}
        <rect x="0" y="830" width="1440" height="70" fill="var(--frame)" stroke="var(--ink)" strokeWidth="8" />
      </svg>
    </div>
  );
}
