import { Module } from '@nestjs/common';
import mongoose from 'mongoose';
import { TwilioSignatureGuard } from '../../infrastructure/twilio/twilio-signature.guard.js';
import { OrchestrationModule } from '../orchestration/orchestration.module.js';
import { MongoVoiceStore } from './mongo-store.js';
import { RelayGateway } from './relay.gateway.js';
import { UsageAlertController } from './usage-alert.controller.js';
import { VoiceController } from './voice.controller.js';
import { VOICE_STORE } from './voice.tokens.js';

@Module({
  imports: [OrchestrationModule],
  controllers: [VoiceController, UsageAlertController],
  providers: [
    TwilioSignatureGuard,
    RelayGateway,
    { provide: VOICE_STORE, useFactory: () => new MongoVoiceStore(() => mongoose.connection.db!.admin().ping()) },
  ],
  exports: [VOICE_STORE],
})
export class VoiceModule {}
