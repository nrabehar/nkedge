import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';

import { HeartbeatModule } from '@core/heartbeat';
import { JournalWorkerModule } from '#/journal';
import { MarketAnalysisWorkerModule } from '#/market-analysis';
import { MarketScannerWorkerModule } from '#/market-scanner';
import { SignalEngineModule } from '#/signal-engine';

@Module({
  imports: [
    HeartbeatModule.of('signals'),
    SignalEngineModule,
    MarketAnalysisWorkerModule,
    MarketScannerWorkerModule,
    JournalWorkerModule,
  ],
})
class SignalsWorkerModule {}

const bootstrap = async (): Promise<void> => {
  const app = await NestFactory.createApplicationContext(SignalsWorkerModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
};

await bootstrap();
