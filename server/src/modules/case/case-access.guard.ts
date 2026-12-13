import { Inject, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { CASE_STORE, type CaseStore } from './case.store.js';

export type CaseRequest = FastifyRequest & { investigationId?: string };

/** Website access (PRD 10.1 B): a bearer token from the case code or the texted link. */
@Injectable()
export class CaseAccessGuard implements CanActivate {
  constructor(@Inject(CASE_STORE) private readonly store: CaseStore) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<CaseRequest>();
    const header = request.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const investigationId = token ? await this.store.investigationByToken(token) : null;
    if (!investigationId) throw new UnauthorizedException();
    request.investigationId = investigationId;
    return true;
  }
}
