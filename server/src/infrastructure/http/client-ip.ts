import { timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';

// Players reach the case API through the website's server, so the address the API sees is the
// website's, the same for everyone. The website therefore sends the player's own address in
// PLAYER_IP_HEADER, together with the shared WEB_API_KEY in WEB_KEY_HEADER. The API believes the
// player address only when the key matches: anyone else sending the header is ignored.

export const PLAYER_IP_HEADER = 'x-player-ip';
export const WEB_KEY_HEADER = 'x-web-key';

interface RequestLike {
  ip: string;
  headers: Record<string, string | string[] | undefined>;
}

const sameSecret = (given: string, expected: string): boolean => {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

/** True when the request comes from the website's server (it carries the shared key). */
export function fromWebServer(request: RequestLike, webApiKey: string | undefined): boolean {
  const key = request.headers[WEB_KEY_HEADER];
  return Boolean(webApiKey) && typeof key === 'string' && sameSecret(key, webApiKey!);
}

/**
 * The address to count a request against: the player's address when the website vouches for it,
 * otherwise the connecting address (behind TRUST_PROXY_HOPS proxies, as Fastify resolved it).
 */
export function clientIp(request: RequestLike, webApiKey: string | undefined): string {
  if (fromWebServer(request, webApiKey)) {
    const player = request.headers[PLAYER_IP_HEADER];
    if (typeof player === 'string' && isIP(player.trim())) return player.trim();
  }
  return request.ip;
}

/**
 * Fastify's trustProxy for a known number of proxies: hop 0 is the connecting socket, so with
 * one proxy the address it appended to X-Forwarded-For is the caller, and anything a caller
 * wrote there itself is ignored. 0 trusts nothing.
 */
export const trustProxyHops = (hops: number) => (_address: string, hop: number) => hop < hops;
