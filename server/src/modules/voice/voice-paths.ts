export const VOICE_PATHS = {
  incoming: '/api/twilio/voice/incoming',
  connectAction: '/api/twilio/voice/connect-action',
  status: '/api/twilio/voice/status',
  relay: '/api/twilio/conversation-relay',
} as const;

/** Twilio account webhooks that are not part of a call. */
export const ACCOUNT_PATHS = {
  /** Usage triggers (spend alerts) call this when the account's price crosses a set value. */
  usageAlert: '/api/twilio/usage-alert',
} as const;
