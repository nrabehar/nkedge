import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';

import { AlertWorkerModule } from '#/alert-worker';
import { CollectorModule } from '#/collector';

@Module({
  imports: [
    CollectorModule,
    AlertWorkerModule.primary(),
  ],
})
class CollectorWorkerModule {}

const bootstrap = async (): Promise<void> => {
  const app = await NestFactory.createApplicationContext(
    CollectorWorkerModule,
    {
      bufferLogs: true,
    },
  );
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
};

await bootstrap();
