'use server';

import type { AccusationInput } from '@mystery-inc/shared';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { ApiError, exchangeCaseCode, submitAccusation } from '@/lib/api';
import { CASE_COOKIE, caseCookieOptions, caseToken } from '@/lib/case-session';
import { playerIp } from '@/lib/player-ip';

export interface FormState {
  error: string | null;
  /** What was typed, kept when the form comes back with an error. */
  value?: string;
}

export async function enterCaseCode(_prev: FormState, form: FormData): Promise<FormState> {
  const code = String(form.get('code') ?? '').trim();
  // New codes have 4 characters; codes from before 2026-12-19 have 6 and still open their case.
  const length = code.replace(/[^a-z0-9]/gi, '').length;
  if (!/^[a-z0-9 .-]{4,12}$/i.test(code) || (length !== 4 && length !== 6)) {
    return { error: 'A case code is four letters and numbers, like K7MQ.', value: code };
  }
  try {
    const { token, accessExpiresAt } = await exchangeCaseCode(code, playerIp(await headers()));
    (await cookies()).set(CASE_COOKIE, token, caseCookieOptions(accessExpiresAt));
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return { error: 'No case has that code. Check it against the one the inspector read out.', value: code };
    if (err instanceof ApiError && err.status === 429) return { error: 'Too many tries from here. Wait a while, then try again.', value: code };
    return { error: err instanceof Error ? err.message : 'Could not open the case.', value: code };
  }
  redirect('/case');
}

export async function leaveCase(): Promise<void> {
  (await cookies()).delete(CASE_COOKIE);
  redirect('/');
}

export async function accuse(input: AccusationInput): Promise<{ error: string | null }> {
  const token = await caseToken();
  if (!token) redirect('/enter');
  try {
    await submitAccusation(token, input);
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) return { error: 'This case is already closed.' };
    if (err instanceof ApiError && err.status === 400) return { error: `The file clerk sent it back: ${err.message}` };
    return { error: err instanceof Error ? err.message : 'Could not file the accusation.' };
  }
  revalidatePath('/case', 'layout');
  return { error: null };
}
