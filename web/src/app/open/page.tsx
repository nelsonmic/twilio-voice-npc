import { redirect } from 'next/navigation';

// The SMS link is /open?t=<token>. Cookies can only be set by a route handler, so hand it on.
export default async function OpenLink({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  redirect(t ? `/api/session/link?t=${encodeURIComponent(t)}` : '/enter');
}
