import { Inject, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { CLOCK, type Clock } from '../../infrastructure/clock.js';
import { accessExpiresAt, CASE_STORE, type CaseStore } from './case.store.js';

export type CaseRequest = FastifyRequest & { investigationId?: string };

/**
 * Website access (PRD 10.1 B): a bearer token from the case code or the texted link. A token
 * stops working when its investigation expires (accessExpiresAt).
 */
@Injectable()
export class CaseAccessGuard implements CanActivate {
  constructor(
    @Inject(CASE_STORE) private readonly store: CaseStore,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<CaseRequest>();
    const header = request.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const access = token ? await this.store.investigationByToken(token) : null;
    if (!access || accessExpiresAt(access.startedAt, this.env.LIMIT_INVESTIGATION_DAYS) <= this.clock.now()) throw new UnauthorizedException();
    request.investigationId = access.investigationId;
    return true;
  }
}
