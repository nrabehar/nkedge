import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';

import { MacroBiasWorkerModule } from '#/macro-bias-worker';
import { MacroCollectorModule } from '#/macro-collector';

@Module({ imports: [MacroCollectorModule, MacroBiasWorkerModule] })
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
