import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { publicEnv } from '@/config/env';
import { ApiError, fetchCase } from './api';

/** The case file's access token: httpOnly, so page scripts can never read it. */
export const CASE_COOKIE = 'mi_case';

export const caseCookieOptions = {
  httpOnly: true,
  secure: publicEnv.production,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 60 * 60 * 24 * 30,
};

export async function caseToken(): Promise<string | null> {
  return (await cookies()).get(CASE_COOKIE)?.value ?? null;
}

/**
 * The open case for this request, fetched once per render. No cookie or a dead token sends the
 * player to the case code page; a server outage is thrown to the error boundary.
 */
export const loadCase = cache(async () => {
  const token = await caseToken();
  if (!token) redirect('/enter');
  try {
    return { token, view: await fetchCase(token) };
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 404)) redirect('/enter?reason=expired');
    throw err;
  }
});
