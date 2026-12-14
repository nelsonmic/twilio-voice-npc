import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import { kalam, lilita, nunito } from '@/lib/fonts';
import '@/styles/globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Mystery Inc.',
    template: '%s — Mystery Inc.',
  },
  description: 'Call one number, question the suspects, and solve the locked study murder at Harrow House.',
  openGraph: {
    title: 'Mystery Inc.',
    description: 'Call one number, question AI suspects who each have something to hide, and solve the case on the website.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#2e2b63',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Every page renders per request, the 404 page too, so Next.js can mark its scripts with the
  // CSP nonce from proxy.ts. A prerendered page would carry no nonce and its scripts would be blocked.
  await connection();
  return (
    <html lang="en" className={`${lilita.variable} ${nunito.variable} ${kalam.variable}`}>
      <body>{children}</body>
    </html>
  );
}
