import { ForbiddenException, Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { ENV } from '../../config/config.module.js';
import { missingOf, type Env } from '../../config/env.js';
import { ConfigMissingException } from './twilio-webhook.js';
import { firstHeader, isValidTwilioRequest, publicUrl } from './signature.js';

/** Every Twilio HTTP webhook must carry a valid X-Twilio-Signature (PRD 19.1). */
@Injectable()
export class TwilioSignatureGuard implements CanActivate {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @InjectPinoLogger(TwilioSignatureGuard.name) private readonly logger: PinoLogger,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    // Config first, so a missing token never reaches the signature check (never `return true`).
    const missing = missingOf(this.env, ['TWILIO_AUTH_TOKEN', 'PUBLIC_HOST'] as const);
    if (missing.length) throw new ConfigMissingException(missing);
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const ok = isValidTwilioRequest({
      authToken: this.env.TWILIO_AUTH_TOKEN,
      signature: firstHeader(request.headers['x-twilio-signature']),
      url: publicUrl(this.env.PUBLIC_HOST!, request.url),
      params: (request.body ?? {}) as Record<string, string>,
    });
    if (!ok) {
      this.logger.warn({ path: request.url.split('?')[0] }, 'rejected request with invalid Twilio signature');
      throw new ForbiddenException('Invalid Twilio signature');
    }
    return true;
  }
}
