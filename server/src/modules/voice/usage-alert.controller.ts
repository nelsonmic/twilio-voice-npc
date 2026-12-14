import { Body, Controller, HttpCode, Inject, Post } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { TwilioForm, TwilioWebhook } from '../../infrastructure/twilio/twilio-webhook.js';
import { ACCOUNT_PATHS } from './voice-paths.js';

/**
 * Spend alerts. A Twilio usage trigger posts here (signed like every Twilio webhook) when the
 * account's spend crosses its value; this logs it at error level so it stands out in the Render
 * logs. Only the trigger's own fields are logged, never the whole body.
 */
@Controller()
@TwilioWebhook()
export class UsageAlertController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @InjectPinoLogger(UsageAlertController.name) private readonly logger: PinoLogger,
  ) {}

  @Post(ACCOUNT_PATHS.usageAlert)
  @HttpCode(204)
  alert(@Body() body: TwilioForm): void {
    // Signed with this account's token, so another account cannot reach here; checked anyway.
    if (this.env.TWILIO_ACCOUNT_SID && body.AccountSid !== this.env.TWILIO_ACCOUNT_SID) {
      this.logger.warn('usage alert for another Twilio account, ignored');
      return;
    }
    this.logger.error(
      {
        triggerSid: body.UsageTriggerSid,
        category: body.UsageCategory,
        triggerBy: body.TriggerBy,
        triggerValue: body.TriggerValue,
        currentValue: body.CurrentValue,
        recurring: body.Recurring || 'once',
        firedAt: body.DateFired,
      },
      'Twilio spend alert: usage crossed a trigger',
    );
  }
}
