import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module.js';
import { HealthController } from './health.controller.js';
import { HttpPipelineModule } from './infrastructure/http/http-pipeline.module.js';
import { DatabaseModule } from './infrastructure/database/database.module.js';
import { AppLoggerModule } from './infrastructure/logging/logger.module.js';
import { VendorsModule } from './infrastructure/vendors.module.js';
import { CaseModule } from './modules/case/case.module.js';
import { GameModule } from './modules/game/game.module.js';
import { OrchestrationModule } from './modules/orchestration/orchestration.module.js';
import { VoiceModule } from './modules/voice/voice.module.js';

@Module({
  imports: [ConfigModule, AppLoggerModule.forRoot(), HttpPipelineModule, DatabaseModule, VendorsModule, GameModule, OrchestrationModule, VoiceModule, CaseModule],
  controllers: [HealthController],
})
export class AppModule {}
