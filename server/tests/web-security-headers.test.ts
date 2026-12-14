import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, createNonce, securityHeaders } from '../../web/src/lib/security-headers.js';

const directive = (policy: string, name: string) => policy.split('; ').find((d) => d.startsWith(`${name} `));

describe('website security headers', () => {
  it('allows only nonce-marked scripts in production, with no eval', () => {
    const policy = contentSecurityPolicy({ nonce: 'abc123', development: false });
    expect(directive(policy, 'script-src')).toBe("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(policy).not.toContain('unsafe-eval');
    expect(policy).not.toContain('ws:');
  });

  it('blocks framing, plugins and other hosts', () => {
    const policy = contentSecurityPolicy({ nonce: 'n', development: false });
    expect(directive(policy, 'frame-ancestors')).toBe("frame-ancestors 'none'");
    expect(directive(policy, 'object-src')).toBe("object-src 'none'");
    expect(directive(policy, 'connect-src')).toBe("connect-src 'self'");
    expect(directive(policy, 'form-action')).toBe("form-action 'self'");
    expect(policy).not.toMatch(/https?:/);
  });

  it('allows the drawn portraits and three.js textures as data: and blob: images', () => {
    expect(directive(contentSecurityPolicy({ nonce: 'n', development: false }), 'img-src')).toBe("img-src 'self' data: blob:");
  });

  it('loosens only what next dev needs', () => {
    const policy = contentSecurityPolicy({ nonce: 'n', development: true });
    expect(directive(policy, 'script-src')).toContain("'unsafe-eval'");
    expect(directive(policy, 'connect-src')).toBe("connect-src 'self' ws:");
  });

  it('sends nosniff, a referrer policy, a permissions policy and no framing', () => {
    const headers = securityHeaders({ nonce: 'n', development: false });
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['Permissions-Policy']).toContain('microphone=()');
    expect(headers['X-Frame-Options']).toBe('DENY');
  });

  it('makes a fresh nonce each time', () => {
    const a = createNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(createNonce()).not.toBe(a);
  });
});
