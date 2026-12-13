import { NextResponse, type NextRequest } from 'next/server';
import { ApiError, fetchCase } from '@/lib/api';
import { CASE_COOKIE, caseCookieOptions } from '@/lib/case-session';

/** The texted link lands here: check the token, keep it in the cookie, go to the board. */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('t') ?? '';
  const to = (path: string) => new URL(path, request.nextUrl.origin);
  if (!token || token.length > 200) return NextResponse.redirect(to('/enter'));
  try {
    await fetchCase(token);
  } catch (err) {
    return NextResponse.redirect(to(err instanceof ApiError && err.status === 401 ? '/enter?reason=link' : '/enter?reason=down'));
  }
  const response = NextResponse.redirect(to('/case'));
  response.cookies.set(CASE_COOKIE, token, caseCookieOptions);
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('Referrer-Policy', 'no-referrer');
  return response;
}
