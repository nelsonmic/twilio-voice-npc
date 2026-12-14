import type { AccessGranted, AccusationInput, CallSummary, CallTranscript, CaseResult, CaseView, StoryPreview } from '@mystery-inc/shared';
import { publicEnv, serverEnv } from '@/config/env';

// Calls to the game API. Used from the web server only (server components, server actions and
// route handlers), so the access token stays in an httpOnly cookie and never reaches page scripts.

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  if (!publicEnv.apiBaseUrl) throw new ApiError(0, 'The case server address is not configured.');
  const { token, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${publicEnv.apiBaseUrl}${path}`, {
      cache: 'no-store',
      ...rest,
      headers: {
        ...(rest.body ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...rest.headers,
      },
    });
  } catch {
    throw new ApiError(0, 'The case server is not answering. Try again in a moment.');
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message = data && typeof data === 'object' && typeof (data as { message?: unknown }).message === 'string' ? (data as { message: string }).message : `Request failed (${res.status})`;
    throw new ApiError(res.status, message);
  }
  return data as T;
}

/**
 * Sends the player's address with the shared key, so the API limits code guesses per player
 * rather than for everyone behind this server. Without a key or an address, sends neither.
 */
export const exchangeCaseCode = (code: string, playerIp?: string) =>
  request<AccessGranted>('/api/access/case-code', {
    method: 'POST',
    body: JSON.stringify({ code }),
    headers: serverEnv.webApiKey && playerIp ? { 'x-web-key': serverEnv.webApiKey, 'x-player-ip': playerIp } : {},
  });
export const fetchCase = (token: string) => request<CaseView>('/api/case', { token });
export const fetchCalls = (token: string) => request<CallSummary[]>('/api/case/calls', { token });
export const fetchTranscript = (token: string, callId: string) => request<CallTranscript>(`/api/case/calls/${encodeURIComponent(callId)}`, { token });
export const submitAccusation = (token: string, input: AccusationInput) =>
  request<CaseResult>('/api/case/accusation', { method: 'POST', token, body: JSON.stringify(input) });
export const fetchStoryPreview = () => request<StoryPreview>('/api/story', { cache: 'force-cache', next: { revalidate: 60 } });
