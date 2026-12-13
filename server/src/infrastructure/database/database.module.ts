import { Global, Module } from '@nestjs/common';
import { DatabaseService, DB_READINESS } from './database.service.js';

@Global()
@Module({
  providers: [DatabaseService, { provide: DB_READINESS, useExisting: DatabaseService }],
  exports: [DB_READINESS],
})
export class DatabaseModule {}
