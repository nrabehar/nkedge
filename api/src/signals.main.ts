import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';

import { MarketAnalysisWorkerModule } from '#/market-analysis';
import { SignalEngineModule } from '#/signal-engine';

@Module({ imports: [SignalEngineModule, MarketAnalysisWorkerModule] })
class SignalsWorkerModule {}

const bootstrap = async (): Promise<void> => {
  const app = await NestFactory.createApplicationContext(SignalsWorkerModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
};

await bootstrap();
