import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import type { AccessGranted, CallSummary, CallTranscript, CaseResult, CaseView, StoryPreview } from '@mystery-inc/shared';
import { STORY_CATALOG, type StoryCatalog } from '../game/game.store.js';
import { presentPreview } from '../game/presenter.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { CLOCK, type Clock } from '../../infrastructure/clock.js';
import { clientIp } from '../../infrastructure/http/client-ip.js';
import { createZodDto } from '../../infrastructure/http/zod-validation.pipe.js';
import { RATE_LIMITER, type RateLimiter } from '../limits/usage.js';
import { CaseAccessGuard, type CaseRequest } from './case-access.guard.js';
import { AccusationError, CaseClosed, CaseNotFound, CaseService } from './case.service.js';
import { CASE_CODE_PATTERN } from '../players/phone.js';
import { accessExpiresAt, CASE_STORE, type CaseStore } from './case.store.js';

class CaseCodeDto extends createZodDto(z.object({ code: z.string().max(40) })) {}
const key = z.string().min(1).max(60);
class AccusationDto extends createZodDto(z.object({
  culprit: key,
  motive: key,
  method: key,
  time: key,
  evidence: z.array(key).max(30).default([]),
  contradictions: z.array(key).max(20).default([]),
  explanation: z.string().trim().max(4000).default(''),
})) {}

/** "k7m-q2p", "K. 7. M." -> "K7MQ2P". */
export const normalizeCaseCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '');

const notFound = (err: unknown): never => {
  if (err instanceof CaseNotFound) throw new NotFoundException();
  throw err;
};

@Controller('api')
export class AccessController {
  constructor(
    @Inject(CASE_STORE) private readonly store: CaseStore,
    @Inject(RATE_LIMITER) private readonly limiter: RateLimiter,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * Exchanges the spoken case code for a website token. Rate limited per player address (PRD 19).
   * An expired investigation's code answers like an unknown one.
   */
  @Post('access/case-code')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async caseCode(@Body() { code }: CaseCodeDto, @Req() request: CaseRequest): Promise<AccessGranted> {
    const allowed = await this.limiter.hit(`case-code:${clientIp(request, this.env.WEB_API_KEY)}`, this.env.RATE_CASE_CODE_ATTEMPTS_PER_HOUR, 3_600_000, this.clock.now());
    if (!allowed) throw new HttpException('too many attempts, try again later', HttpStatus.TOO_MANY_REQUESTS);
    const normalized = normalizeCaseCode(code);
    const access = CASE_CODE_PATTERN.test(normalized) ? await this.store.investigationByCaseCode(normalized) : null;
    const expiresAt = access ? accessExpiresAt(access.startedAt, this.env.LIMIT_INVESTIGATION_DAYS) : null;
    if (!access || !expiresAt || expiresAt <= this.clock.now()) throw new NotFoundException('no case with that code');
    return { token: await this.store.issueAccessToken(access.investigationId), investigationId: access.investigationId, accessExpiresAt: expiresAt.toISOString() };
  }
}

@Controller('api/case')
@UseGuards(CaseAccessGuard)
export class CaseController {
  constructor(private readonly cases: CaseService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  view(@Req() request: CaseRequest): Promise<CaseView> {
    return this.cases.view(request.investigationId!).catch(notFound);
  }

  @Get('calls')
  @Header('Cache-Control', 'no-store')
  calls(@Req() request: CaseRequest): Promise<CallSummary[]> {
    return this.cases.calls(request.investigationId!).catch(notFound);
  }

  @Get('calls/:callId')
  @Header('Cache-Control', 'no-store')
  transcript(@Req() request: CaseRequest, @Param('callId') callId: string): Promise<CallTranscript> {
    return this.cases.transcript(request.investigationId!, callId).catch(notFound);
  }

  @Post('accusation')
  @HttpCode(201)
  @Header('Cache-Control', 'no-store')
  async accuse(@Req() request: CaseRequest, @Body() input: AccusationDto): Promise<CaseResult> {
    try {
      return await this.cases.accuse(request.investigationId!, input);
    } catch (err) {
      if (err instanceof CaseClosed) throw new ConflictException('this case is already closed');
      if (err instanceof AccusationError) throw new BadRequestException(err.message);
      return notFound(err);
    }
  }
}

/** Public: the published story's landing preview. Cached briefly; it changes only on a new seed. */
@Controller('api/story')
export class StoryController {
  constructor(@Inject(STORY_CATALOG) private readonly catalog: StoryCatalog) {}

  @Get()
  @Header('Cache-Control', 'public, max-age=60')
  async preview(): Promise<StoryPreview> {
    const book = await this.catalog.published();
    if (!book) throw new NotFoundException('no story is published');
    return presentPreview(book);
  }
}
