import type { CharacterLook } from '@mystery-inc/shared';

// Draws a character as a cartoon bust (SVG markup) from their look and an expression. Pure and
// dependency free, so it runs in the browser (portraits, three.js textures) and in Node (checks).
// Colours are literal hex because the result is also used as an image, where CSS variables don't
// resolve. The ink and paper values mirror tokens.css.

export type Expression = 'neutral' | 'smile' | 'thinking' | 'suspicious' | 'worried' | 'surprised';

const INK = '#1a1423';
const PAPER = '#fffaf0';
const MOUTH = '#6b2430';
const SWEAT = '#8fb3ff';
const BLUSH = '#e5533d';

const HEX = /^#[0-9a-f]{6}$/i;
const safe = (c: string, fallback: string) => (HEX.test(c) ? c : fallback);

/** Darker version of a colour, for cel shading. */
function shade(hex: string, k = 0.78): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) * k);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

/** Shapes merged into one silhouette with a single ink outline (outline pass, then fill pass). */
function blob(shapes: string[], fill: string, width = 8): string {
  const outline = shapes.map((s) => s.replace('/>', ` fill="${INK}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"/>`)).join('');
  const body = shapes.map((s) => s.replace('/>', ` fill="${fill}"/>`)).join('');
  return outline + body;
}

const p = (d: string) => `<path d="${d}"/>`;
const c = (cx: number, cy: number, r: number) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
const e = (cx: number, cy: number, rx: number, ry: number, rot = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"${rot ? ` transform="rotate(${rot} ${cx} ${cy})"` : ''}/>`;

const HEAD = 'M50,92 C48,38 152,38 150,92 C150,134 126,154 100,154 C74,154 50,134 50,92 Z';
const BODY = 'M14,222 C14,180 48,162 84,157 L116,157 C152,162 186,180 186,222 Z';

interface Face {
  brows: [number, number, number, number]; // left outer y, left inner y, right inner y, right outer y
  gaze: [number, number];
  eyeScale: number;
  lids: number; // 0 open, 0.5 half closed
  mouth: string;
  mouthFill: boolean;
  blush: boolean;
  sweat: boolean;
}

const FACES: Record<Expression, Face> = {
  neutral: { brows: [76, 75, 75, 76], gaze: [0, 1], eyeScale: 1, lids: 0.12, mouth: 'M90,131 Q100,135 110,131', mouthFill: false, blush: false, sweat: false },
  smile: { brows: [74, 71, 71, 74], gaze: [0, 0], eyeScale: 1, lids: 0, mouth: 'M84,126 Q100,148 116,126 Q100,133 84,126 Z', mouthFill: true, blush: true, sweat: false },
  thinking: { brows: [70, 72, 78, 79], gaze: [-4, -4], eyeScale: 1, lids: 0.1, mouth: 'M90,133 Q98,129 110,128', mouthFill: false, blush: false, sweat: false },
  suspicious: { brows: [74, 81, 81, 74], gaze: [5, 1], eyeScale: 0.95, lids: 0.5, mouth: 'M89,132 Q101,131 111,127', mouthFill: false, blush: false, sweat: false },
  worried: { brows: [80, 71, 71, 80], gaze: [-1, 2], eyeScale: 0.95, lids: 0.05, mouth: 'M88,134 Q94,129 100,132 Q106,135 112,130', mouthFill: false, blush: false, sweat: true },
  surprised: { brows: [66, 64, 64, 66], gaze: [0, 0], eyeScale: 1.15, lids: 0, mouth: 'M100,124 C110,124 110,140 100,140 C90,140 90,124 100,124 Z', mouthFill: true, blush: false, sweat: false },
};

function hairBack(look: CharacterLook, hair: string): string {
  switch (look.hairStyle) {
    case 'bob':
      return blob([p('M40,100 C34,26 166,26 160,100 L164,146 C152,158 136,152 132,140 L68,140 C64,152 48,158 36,146 Z')], hair);
    case 'ponytail':
      return blob([p('M136,62 C182,66 192,132 170,164 C160,174 146,164 152,150 C166,122 156,96 134,84 Z')], hair) + blob([e(143, 70, 9, 13, 20)], safe(look.accent, '#f2c230'), 6);
    case 'bun':
      return blob([c(100, 38, 21)], hair);
    default:
      return '';
  }
}

function hairFront(look: CharacterLook, hair: string): string {
  switch (look.hairStyle) {
    case 'crop': {
      const bumps: string[] = [p('M48,96 C42,36 158,36 152,96 C146,74 128,64 100,66 C72,64 54,74 48,96 Z')];
      for (let a = 190; a <= 350; a += 20) {
        const r = (a * Math.PI) / 180;
        bumps.push(c(100 + Math.cos(r) * 50, 84 + Math.sin(r) * 42, 13));
      }
      return blob(bumps, hair);
    }
    case 'bob':
      return blob([p('M48,96 C44,42 156,42 152,96 C144,74 126,62 104,62 C92,70 70,70 48,96 Z')], hair);
    case 'slick':
      return blob([p('M49,94 C44,42 156,42 151,94 C146,74 132,66 112,66 C98,66 80,64 66,72 C58,77 52,84 49,94 Z'), e(114, 52, 32, 15, -12)], hair);
    case 'ponytail':
    case 'bun':
      return blob([p('M49,96 C44,40 156,40 151,96 C144,74 126,64 100,63 C74,64 56,74 49,96 Z')], hair);
    case 'bald':
      return blob([e(54, 84, 7, 12), e(146, 84, 7, 12)], hair, 6) + `<ellipse cx="82" cy="58" rx="12" ry="6" fill="${PAPER}" opacity="0.45" transform="rotate(-20 82 58)"/>`;
  }
}

function outfit(look: CharacterLook, id: string): string {
  const coat = safe(look.outfitColor, '#2f3e7a');
  const shirt = safe(look.shirtColor, PAPER);
  const accent = safe(look.accent, '#e5533d');
  const dark = shade(coat, 0.72);
  const has = (a: CharacterLook['accessories'][number]) => look.accessories.includes(a);
  let out = `<clipPath id="${id}-body"><path d="${BODY}"/></clipPath>`;
  out += `<path d="${BODY}" fill="${coat}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`;
  out += `<g clip-path="url(#${id}-body)"><ellipse cx="190" cy="215" rx="50" ry="70" fill="${dark}"/></g>`;

  if (look.outfit === 'blouse') {
    out += `<path d="M82,157 Q100,182 118,157 Z" fill="${safe(look.skin, '#e0ac69')}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
    out += `<path d="M60,168 L66,222 M140,168 L134,222" stroke="${dark}" stroke-width="4"/>`;
  } else {
    out += `<path d="M84,157 L100,196 L116,157 Z" fill="${shirt}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
    out += `<path d="M84,157 L91,178 L100,166 Z M116,157 L109,178 L100,166 Z" fill="${shirt}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;
  }
  if (has('tie')) {
    out += `<path d="M96,170 L104,170 L109,210 L100,222 L91,210 Z" fill="${accent}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;
    out += `<path d="M94,164 L106,164 L104,172 L96,172 Z" fill="${shade(accent, 0.8)}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;
  }
  if (look.outfit === 'trench') {
    out += `<path d="M84,157 L62,170 L76,214 L94,190 Z M116,157 L138,170 L124,214 L106,190 Z" fill="${coat}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
    out += `<path d="M84,157 L70,150 L64,170 Z M116,157 L130,150 L136,170 Z" fill="${dark}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
    out += `<circle cx="74" cy="206" r="3.5" fill="${INK}"/><circle cx="126" cy="206" r="3.5" fill="${INK}"/>`;
  } else if (look.outfit === 'suit') {
    out += `<path d="M84,157 L74,172 L88,214 L98,196 Z M116,157 L126,172 L112,214 L102,196 Z" fill="${dark}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
    out += `<path d="M44,196 L60,196 L56,188 L50,194 L46,188 Z" fill="${PAPER}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  } else if (look.outfit === 'cardigan') {
    out += `<path d="M84,157 L96,222 M116,157 L104,222" stroke="${INK}" stroke-width="4"/>`;
    for (const y of [184, 202]) out += `<circle cx="${y === 184 ? 93 : 95}" cy="${y}" r="3.5" fill="${accent}" stroke="${INK}" stroke-width="2.5"/>`;
  }
  if (has('scarf')) {
    out += `<path d="M80,150 C88,166 112,166 120,150 L124,162 C112,178 88,178 76,162 Z" fill="${accent}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
    out += `<path d="M108,168 L120,204 L106,206 L100,172 Z" fill="${accent}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  }
  if (has('pearls')) {
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const x = 82 + t * 36;
      const y = 160 + Math.sin(t * Math.PI) * 14;
      out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${PAPER}" stroke="${INK}" stroke-width="2"/>`;
    }
  }
  return out;
}

export interface DrawOptions {
  expression?: Expression;
  blink?: boolean;
  /** Unique per drawing on a page (clip path ids). */
  id?: string;
  title?: string;
}

/** A cartoon bust, 200 by 222, transparent background. */
export function drawCharacter(look: CharacterLook, opts: DrawOptions = {}): string {
  const id = (opts.id ?? 'toon').replace(/[^a-z0-9-]/gi, '');
  const face = FACES[opts.expression ?? 'neutral'];
  const skin = safe(look.skin, '#e0ac69');
  const hair = safe(look.hair, '#2a1d17');
  const iris = safe(look.eyes, '#3b2416');
  const skinShade = shade(skin, 0.84);
  const has = (a: CharacterLook['accessories'][number]) => look.accessories.includes(a);

  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 222" role="img"${opts.title ? ` aria-label="${opts.title.replace(/[<>"&]/g, '')}"` : ' aria-hidden="true"'}>`;
  s += `<defs><clipPath id="${id}-head"><path d="${HEAD}"/></clipPath></defs>`;
  s += hairBack(look, hair);
  // neck
  s += `<path d="M86,124 L86,164 L114,164 L114,124 Z" fill="${skin}" stroke="${INK}" stroke-width="4"/>`;
  s += `<path d="M86,140 Q100,150 114,140 L114,128 L86,128 Z" fill="${skinShade}"/>`;
  s += outfit(look, id);
  // ears
  s += `<ellipse cx="51" cy="100" rx="10" ry="14" fill="${skin}" stroke="${INK}" stroke-width="4"/><ellipse cx="149" cy="100" rx="10" ry="14" fill="${skin}" stroke="${INK}" stroke-width="4"/>`;
  if (has('earrings')) s += `<circle cx="50" cy="118" r="4.5" fill="#f6b627" stroke="${INK}" stroke-width="2.5"/><circle cx="150" cy="118" r="4.5" fill="#f6b627" stroke="${INK}" stroke-width="2.5"/>`;
  // head with a cel shadow down the right side
  s += `<path d="${HEAD}" fill="${skin}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`;
  s += `<g clip-path="url(#${id}-head)"><path d="M150,40 C128,70 132,130 104,160 L160,160 Z" fill="${skinShade}"/></g>`;
  s += hairFront(look, hair);

  // eyes
  for (const [cx, side] of [
    [80, -1],
    [120, 1],
  ] as const) {
    const ry = 15 * face.eyeScale;
    const rx = 12 * face.eyeScale;
    if (opts.blink) {
      s += `<path d="M${cx - rx},97 Q${cx},${103} ${cx + rx},97" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`;
      continue;
    }
    s += `<ellipse cx="${cx}" cy="96" rx="${rx}" ry="${ry}" fill="${PAPER}" stroke="${INK}" stroke-width="4"/>`;
    const gx = cx + face.gaze[0];
    const gy = 98 + face.gaze[1];
    const ir = face.eyeScale > 1.1 ? 6 : 8;
    s += `<circle cx="${gx}" cy="${gy}" r="${ir}" fill="${iris}"/><circle cx="${gx}" cy="${gy}" r="${ir / 2}" fill="${INK}"/><circle cx="${gx - 3}" cy="${gy - 3}" r="2.6" fill="${PAPER}"/>`;
    if (face.lids > 0) {
      const lidY = 96 - ry + ry * 2 * face.lids;
      s += `<path d="M${cx - rx - 2},96 C${cx - rx - 2},${96 - ry - 4} ${cx + rx + 2},${96 - ry - 4} ${cx + rx + 2},96 L${cx + rx + 2},${lidY} Q${cx},${lidY + 3} ${cx - rx - 2},${lidY} Z" fill="${skin}"/>`;
      s += `<path d="M${cx - rx},${lidY} Q${cx},${lidY + 3} ${cx + rx},${lidY}" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
    }
    void side;
  }
  // brows: ink under, hair colour on top, so they read on any skin
  const [lo, li, ri, ro] = face.brows;
  const browColor = look.hairStyle === 'bald' ? shade(hair, 0.9) : hair;
  for (const [d, w] of [
    [`M66,${lo} Q78,${Math.min(lo, li) - 4} 92,${li} M108,${ri} Q122,${Math.min(ri, ro) - 4} 134,${ro}`, 12],
    [`M66,${lo} Q78,${Math.min(lo, li) - 4} 92,${li} M108,${ri} Q122,${Math.min(ri, ro) - 4} 134,${ro}`, 6],
  ] as const) {
    s += `<path d="${d}" fill="none" stroke="${w === 12 ? INK : browColor}" stroke-width="${w}" stroke-linecap="round"/>`;
  }
  // nose
  s += `<path d="M101,101 Q108,114 99,117" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`;
  if (has('moustache')) {
    s += blob([p('M84,123 C90,114 99,117 100,121 C101,117 110,114 116,123 C110,128 104,126 100,124 C96,126 90,128 84,123 Z')], hair, 6);
  }
  // mouth
  s += face.mouthFill
    ? `<path d="${face.mouth}" fill="${MOUTH}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`
    : `<path d="${face.mouth}" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`;
  if (face.blush) s += `<ellipse cx="70" cy="118" rx="9" ry="5" fill="${BLUSH}" opacity="0.35"/><ellipse cx="130" cy="118" rx="9" ry="5" fill="${BLUSH}" opacity="0.35"/>`;
  if (face.sweat) s += `<path d="M146,66 C152,76 154,82 148,84 C142,84 142,76 146,66 Z" fill="${SWEAT}" stroke="${INK}" stroke-width="3"/>`;
  if (has('glasses')) {
    s += `<rect x="63" y="82" width="34" height="28" rx="10" fill="${PAPER}" fill-opacity="0.18" stroke="${INK}" stroke-width="4"/><rect x="103" y="82" width="34" height="28" rx="10" fill="${PAPER}" fill-opacity="0.18" stroke="${INK}" stroke-width="4"/><path d="M97,94 Q100,90 103,94 M63,92 L52,90 M137,92 L148,90" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
  }
  return `${s}</svg>`;
}

/** Same drawing as a data URL, for <img> and three.js textures. */
export const characterDataUrl = (look: CharacterLook, opts: DrawOptions = {}) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(drawCharacter(look, opts))}`;
