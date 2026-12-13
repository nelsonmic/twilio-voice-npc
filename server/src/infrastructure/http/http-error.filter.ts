import { Catch, HttpException, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';

/** Every error answer has this shape. `message` is safe to show a player. */
export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
  issues?: { path: string; code: string }[];
}

const CODES: Record<number, string> = {
  400: 'bad_request',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  409: 'conflict',
  413: 'payload_too_large',
  415: 'unsupported_media_type',
  429: 'too_many_requests',
  500: 'internal_error',
  503: 'unavailable',
};
const DEFAULT_MESSAGES: Record<number, string> = {
  400: 'invalid request',
  404: 'not found',
  413: 'request too large',
  415: 'unsupported content type',
  500: 'Something went wrong on our side. Please try again.',
};

const statusOf = (error: unknown): number | null => {
  const status = (error as { statusCode?: unknown } | null)?.statusCode;
  return typeof status === 'number' && status >= 400 && status < 600 ? status : null;
};

/**
 * The one error format for HTTP routes. HttpExceptions keep their status and message; errors
 * from Fastify itself (bad JSON, too large) keep their 4xx status with a plain message; anything
 * else is a 500 that names nothing internal and is logged in full. Route filters (the Twilio
 * one) still answer first on their routes.
 */
@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  constructor(@InjectPinoLogger(HttpErrorFilter.name) private readonly logger: PinoLogger) {}

  catch(error: unknown, host: ArgumentsHost) {
    if (host.getType() !== 'http') {
      this.logger.error({ err: error }, 'unhandled error outside an HTTP request');
      return;
    }
    const request = host.switchToHttp().getRequest<FastifyRequest>();
    const reply = host.switchToHttp().getResponse<FastifyReply>();
    const body = this.toBody(error);
    const path = request.routeOptions?.url ?? 'unmatched';
    if (body.statusCode >= 500) this.logger.error({ err: error, method: request.method, path }, 'request failed');
    else this.logger.debug({ status: body.statusCode, method: request.method, path }, 'request refused');
    if (reply.sent) return;
    return reply.code(body.statusCode).type('application/json').send(body);
  }

  private toBody(error: unknown): ErrorBody {
    if (error instanceof HttpException) {
      const statusCode = error.getStatus();
      const response = error.getResponse();
      const raw = typeof response === 'string' ? response : (response as { message?: unknown }).message;
      const message = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw.join('; ') : (DEFAULT_MESSAGES[statusCode] ?? error.message);
      const issues = typeof response === 'object' ? (response as { issues?: ErrorBody['issues'] }).issues : undefined;
      return { statusCode, error: CODES[statusCode] ?? `http_${statusCode}`, message, ...(issues ? { issues } : {}) };
    }
    const status = statusOf(error);
    if (status && status < 500) return { statusCode: status, error: CODES[status] ?? `http_${status}`, message: DEFAULT_MESSAGES[status] ?? 'invalid request' };
    return { statusCode: 500, error: CODES[500], message: DEFAULT_MESSAGES[500] };
  }
}
