import { z } from 'zod';

// The web's one door in (spec _root/0001). Imports only zod (no @/ paths), so a server test can
// import it. publicEnv is NEXT_PUBLIC_ only and reaches the browser; serverEnv (at the end) holds
// the one server only value, which Next.js leaves out of browser code.
// Next.js only inlines NEXT_PUBLIC_ values written out in full, so each is read by its literal name.
const raw: Record<WebEnvKey, string | undefined> = {
  NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
  NEXT_PUBLIC_GAME_PHONE_NUMBER: process.env.NEXT_PUBLIC_GAME_PHONE_NUMBER,
  NEXT_PUBLIC_FEATURE_LANDING_SCENE: process.env.NEXT_PUBLIC_FEATURE_LANDING_SCENE,
  NEXT_PUBLIC_FEATURE_TITLE_SEQUENCE: process.env.NEXT_PUBLIC_FEATURE_TITLE_SEQUENCE,
};

const FIELDS = {
  NEXT_PUBLIC_API_BASE_URL: { schema: z.url({ protocol: /^https?$/ }).transform((v) => v.replace(/\/+$/, '')), fallback: undefined as string | undefined, requiredForBuild: true },
  NEXT_PUBLIC_GAME_PHONE_NUMBER: { schema: z.string().trim().regex(/^\+[1-9]\d{6,14}$/), fallback: undefined as string | undefined, requiredForBuild: true },
  NEXT_PUBLIC_FEATURE_LANDING_SCENE: { schema: z.stringbool(), fallback: true, requiredForBuild: false },
  NEXT_PUBLIC_FEATURE_TITLE_SEQUENCE: { schema: z.stringbool(), fallback: true, requiredForBuild: false },
} as const;

export type WebEnvKey = keyof typeof FIELDS;
export const WEB_ENV_KEYS = Object.keys(FIELDS) as WebEnvKey[];

export interface WebEnv {
  /** Game API base URL. In development it falls back to the local server. */
  apiBaseUrl: string | undefined;
  /** The central game number (E.164), or undefined: the call bar is then hidden. */
  phoneNumber: string | undefined;
  landingScene: boolean;
  titleSequence: boolean;
  /** A production build: cookies are then sent over HTTPS only. */
  production: boolean;
}

/** Never throws: an unset or malformed value takes its fallback. */
export function parseWebEnv(source: Partial<Record<WebEnvKey, string | undefined>>, nodeEnv = process.env.NODE_ENV): WebEnv {
  const value = <K extends WebEnvKey>(key: K) => {
    const input = source[key];
    if (input === undefined || input.trim() === '') return FIELDS[key].fallback;
    const parsed = FIELDS[key].schema.safeParse(input);
    return parsed.success ? parsed.data : FIELDS[key].fallback;
  };
  const apiBaseUrl = (value('NEXT_PUBLIC_API_BASE_URL') as string | undefined) ?? (nodeEnv === 'production' ? undefined : 'http://localhost:9101');
  return {
    apiBaseUrl,
    phoneNumber: value('NEXT_PUBLIC_GAME_PHONE_NUMBER') as string | undefined,
    landingScene: value('NEXT_PUBLIC_FEATURE_LANDING_SCENE') as boolean,
    titleSequence: value('NEXT_PUBLIC_FEATURE_TITLE_SEQUENCE') as boolean,
    production: nodeEnv === 'production',
  };
}

/** Names of values a production build needs that are not set or not valid. */
export function validateWebEnv(source: Partial<Record<WebEnvKey, string | undefined>> = raw): WebEnvKey[] {
  return WEB_ENV_KEYS.filter((key) => {
    if (!FIELDS[key].requiredForBuild) return false;
    const input = source[key];
    return input === undefined || !FIELDS[key].schema.safeParse(input).success;
  });
}

export const publicEnv: WebEnv = parseWebEnv(raw);

/** True under `next dev`. Read here so env stays in this module (spec 0001). */
export const isDevelopment = process.env.NODE_ENV === 'development';

// Server only values: never NEXT_PUBLIC_, read only by server code (lib/api.ts).
export const WEB_SERVER_ENV_KEYS = ['WEB_API_KEY'] as const;
export type WebServerEnvKey = (typeof WEB_SERVER_ENV_KEYS)[number];

export interface WebServerEnv {
  /**
   * Shared with the game API (same value as WEB_API_KEY in server/.env). Sent with the player's
   * address so the API can rate limit each player. Unset or shorter than 32 characters: not sent,
   * and the API then counts every player as the website.
   */
  webApiKey: string | undefined;
}

export function parseWebServerEnv(source: Partial<Record<WebServerEnvKey, string | undefined>>): WebServerEnv {
  const key = source.WEB_API_KEY?.trim();
  return { webApiKey: key && key.length >= 32 ? key : undefined };
}

export const serverEnv: WebServerEnv = parseWebServerEnv({ WEB_API_KEY: process.env.WEB_API_KEY });
