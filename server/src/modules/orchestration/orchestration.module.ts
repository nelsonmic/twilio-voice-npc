import { Module } from '@nestjs/common';
import { CaseModule } from '../case/case.module.js';
import { Orchestrator } from './orchestrator.js';
import { TURN_HANDLER } from './turn.js';

@Module({
  imports: [CaseModule],
  providers: [Orchestrator, { provide: TURN_HANDLER, useExisting: Orchestrator }],
  exports: [TURN_HANDLER],
})
export class OrchestrationModule {}
