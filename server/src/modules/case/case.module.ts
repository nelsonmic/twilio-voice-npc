import { Module } from '@nestjs/common';
import { CaseAccessGuard } from './case-access.guard.js';
import { AccessController, CaseController, StoryController } from './case.controller.js';
import { CaseService } from './case.service.js';

@Module({
  controllers: [AccessController, CaseController, StoryController],
  providers: [CaseService, CaseAccessGuard],
  exports: [CaseService],
})
export class CaseModule {}
