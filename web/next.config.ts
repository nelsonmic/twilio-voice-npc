import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';
import { validateWebEnv } from './src/config/env';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
};

// Only a production build is stopped by a missing value; next dev and the browser never throw.
export default function config(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_BUILD) {
    const missing = validateWebEnv();
    if (missing.length) throw new Error(`Missing for a production build: ${missing.join(', ')}`);
  }
  return nextConfig;
}
