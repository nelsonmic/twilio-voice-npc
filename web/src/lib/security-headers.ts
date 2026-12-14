// The website's security headers, built per request by middleware.ts. No @/ imports, so a server
// test can import it.
//
// Scripts: only Next.js's own, marked with a fresh nonce; 'strict-dynamic' lets them load the page
// chunks (GSAP and three.js are bundled, so nothing comes from another host). Styles keep
// 'unsafe-inline' because React writes style="" attributes (tilts, colours) and next/font inlines
// its @font-face rules. Images allow data: and blob: for the drawn portraits and three.js textures.
// Every API call happens on the web server, so the browser only talks to this site.

export interface SecurityHeaderOptions {
  nonce: string;
  /** next dev: React needs eval for its error overlay, and hot reload uses a WebSocket. */
  development: boolean;
}

export function contentSecurityPolicy({ nonce, development }: SecurityHeaderOptions): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(development ? ["'unsafe-eval'"] : [])],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'", ...(development ? ['ws:'] : [])],
    'worker-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}

/** Every header the website sends with a page. */
export function securityHeaders(options: SecurityHeaderOptions): Record<string, string> {
  return {
    'Content-Security-Policy': contentSecurityPolicy(options),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    // The game needs none of these; the phone call happens outside the browser.
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
    // Older browsers that ignore frame-ancestors.
    'X-Frame-Options': 'DENY',
  };
}

/** A fresh nonce for one response: 16 random bytes, base64. */
export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}
