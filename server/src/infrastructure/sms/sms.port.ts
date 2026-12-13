// The SMS port (spec _root/0002): texts the private case link after a first call (PRD 3.3).

export interface SmsMessage {
  /** E.164 number. Never logged. */
  to: string;
  body: string;
}

export interface SmsSender {
  readonly provider: string;
  /** Resolves with the provider's message id. Throws on failure; callers never fail a call over it. */
  send(message: SmsMessage): Promise<{ id: string }>;
}

export const SMS_SENDER = Symbol('SMS_SENDER');
