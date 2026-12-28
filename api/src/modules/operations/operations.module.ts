import { Module } from '@nestjs/common';

import { HeartbeatModule } from '@core/heartbeat';
import { OperationsController } from './operations.controller';
import { OperationsService } from './operations.service';

@Module({
  imports: [HeartbeatModule.of('api')],
  controllers: [OperationsController],
  providers: [OperationsService],
  exports: [OperationsService],
})
export class OperationsModule {}
