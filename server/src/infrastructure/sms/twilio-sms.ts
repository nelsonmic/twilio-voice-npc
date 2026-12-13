import twilio from 'twilio';
import type { SmsMessage, SmsSender } from './sms.port.js';

/** Twilio Programmable Messaging, sent from the game number. */
export class TwilioSmsSender implements SmsSender {
  readonly provider = 'twilio';
  private readonly client: ReturnType<typeof twilio>;

  constructor(accountSid: string, authToken: string, private readonly from: string) {
    this.client = twilio(accountSid, authToken);
  }

  async send(message: SmsMessage): Promise<{ id: string }> {
    const sent = await this.client.messages.create({ to: message.to, from: this.from, body: message.body });
    return { id: sent.sid };
  }
}
