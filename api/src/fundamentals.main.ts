import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';

import { HeartbeatModule } from '@core/heartbeat';
import { AlertWorkerModule } from '#/alert-worker';
import { MacroBiasWorkerModule } from '#/macro-bias-worker';
import { MacroCollectorModule } from '#/macro-collector';

@Module({
  imports: [
    MacroCollectorModule,
    MacroBiasWorkerModule,
    AlertWorkerModule.standby(),
    HeartbeatModule.of('fundamentals'),
  ],
})
class FundamentalsWorkerModule {}

const bootstrap = async (): Promise<void> => {
  const app = await NestFactory.createApplicationContext(
    FundamentalsWorkerModule,
    {
      bufferLogs: true,
    },
  );
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
};

await bootstrap();
