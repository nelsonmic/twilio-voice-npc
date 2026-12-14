import { NextResponse, type NextRequest } from 'next/server';
import { publicEnv } from '@/config/env';
import { createNonce, securityHeaders } from '@/lib/security-headers';

/**
 * Sets the security headers on every page. The CSP nonce goes on the request too, so Next.js
 * puts it on its own inline scripts. Every page already renders per request, so the nonce costs
 * no caching.
 */
export function middleware(request: NextRequest) {
  const headers = securityHeaders({ nonce: createNonce(), development: !publicEnv.production });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('Content-Security-Policy', headers['Content-Security-Policy']);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
  return response;
}

export const config = {
  // Pages and route handlers; not the hashed build files, images or the icon.
  matcher: [
    {
      source: '/((?!_next/static|_next/image|favicon.ico|icon.svg).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
