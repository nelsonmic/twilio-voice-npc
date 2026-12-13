import type { SmsMessage, SmsSender } from './sms.port.js';

/** Keeps texts in memory instead of sending them: free, and tests can read the outbox. */
export class MockSmsSender implements SmsSender {
  readonly provider = 'mock';
  readonly outbox: SmsMessage[] = [];

  async send(message: SmsMessage): Promise<{ id: string }> {
    this.outbox.push(message);
    return { id: `SMmock${this.outbox.length}` };
  }
}
