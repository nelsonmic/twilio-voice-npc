import { Module } from '@nestjs/common';
import { Orchestrator } from './orchestrator.js';
import { TURN_HANDLER } from './turn.js';

@Module({
  providers: [Orchestrator, { provide: TURN_HANDLER, useExisting: Orchestrator }],
  exports: [TURN_HANDLER],
})
export class OrchestrationModule {}
