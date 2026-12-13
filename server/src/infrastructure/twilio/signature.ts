import twilio from 'twilio';

/**
 * Twilio signs each webhook with the full URL it requested plus the POST params.
 * Behind ngrok or a proxy the request's own host is not the one Twilio used,
 * so the URL is always rebuilt from PUBLIC_HOST.
 */
export function publicUrl(publicHost: string, pathAndQuery: string, scheme: 'https' | 'wss' = 'https'): string {
  return `${scheme}://${publicHost}${pathAndQuery}`;
}

export function isValidTwilioRequest(opts: {
  authToken: string | undefined;
  signature: string | undefined;
  url: string;
  params: Record<string, string>;
}): boolean {
  // An empty key would make every signature forgeable: refuse, whatever the caller checked first.
  if (!opts.authToken || opts.authToken.trim() === '' || !opts.signature) return false;
  return twilio.validateRequest(opts.authToken, opts.signature, opts.url, opts.params);
}

/** Used by tests and the relay simulator to sign requests the way Twilio does. */
export function signTwilioRequest(authToken: string, url: string, params: Record<string, string>): string {
  return twilio.getExpectedTwilioSignature(authToken, url, params);
}

/** A header may arrive as an array; Twilio sends one signature, so take the first. */
export function firstHeader(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
