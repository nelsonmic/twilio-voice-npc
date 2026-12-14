import { isIP } from 'node:net';

/**
 * The player's address as this web server sees it, from the request headers. x-real-ip first
 * (hosts and nginx set it to the connecting client); else the last x-forwarded-for entry, which
 * the nearest proxy appended. Earlier entries are whatever the browser sent, so they are never
 * used. Undefined when there is none (local dev without a proxy).
 */
export function playerIp(headers: { get(name: string): string | null }): string | undefined {
  const real = headers.get('x-real-ip')?.trim();
  if (real && isIP(real)) return real;
  const last = headers.get('x-forwarded-for')?.split(',').pop()?.trim();
  return last && isIP(last) ? last : undefined;
}
