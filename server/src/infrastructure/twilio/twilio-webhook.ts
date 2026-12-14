import { applyDecorators, Catch, UseFilters, UseGuards, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { ACCOUNT_PATHS, VOICE_PATHS } from '../../modules/voice/voice-paths.js';
import { TwilioSignatureGuard } from './twilio-signature.guard.js';
import { createZodDto } from '../http/zod-validation.pipe.js';
import { hangupTwiml, sayAndHangupTwiml } from './twiml.js';

/**
 * A request needed a setting that is not configured. Extends Error, not HttpException: if the
 * filter were ever missing, Nest's default filter answers 500, which still refuses the request.
 */
export class ConfigMissingException extends Error {
  constructor(readonly missing: string[]) {
    super(`not configured: ${missing.join(', ')}`);
    this.name = 'ConfigMissingException';
  }
}

export const CLOSED_LINE = 'The line is closed right now. Please try again later.';

/** Answers each Twilio route safely when its config is missing (spec _root/0001). */
@Catch(ConfigMissingException)
export class TwilioConfigFilter implements ExceptionFilter {
  constructor(@InjectPinoLogger(TwilioConfigFilter.name) private readonly logger: PinoLogger) {}

  catch(error: ConfigMissingException, host: ArgumentsHost) {
    const request = host.switchToHttp().getRequest<FastifyRequest>();
    const reply = host.switchToHttp().getResponse<FastifyReply>();
    const route = request.routeOptions.url;
    this.logger.error({ missing: error.missing, path: route }, 'config missing, line closed');
    if (route === VOICE_PATHS.status || route === ACCOUNT_PATHS.usageAlert) return reply.code(503).send();
    const twiml = route === VOICE_PATHS.incoming ? sayAndHangupTwiml(CLOSED_LINE) : hangupTwiml();
    return reply.code(200).type('text/xml').send(twiml);
  }
}

/**
 * Every Twilio HTTP route carries this one decorator, so the guard and the filter can't be separated.
 * Outside the HTTP rate limit: every request is signed, and Twilio's addresses are shared by all calls.
 */
export const TwilioWebhook = () => applyDecorators(SkipThrottle(), UseGuards(TwilioSignatureGuard), UseFilters(TwilioConfigFilter));

/** A Twilio webhook body: form fields, all strings. */
export class TwilioForm extends createZodDto(z.record(z.string(), z.string())) {}
