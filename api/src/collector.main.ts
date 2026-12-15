import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';

import { CollectorModule } from '#/collector/collector.module';

const bootstrap = async (): Promise<void> => {
  const app = await NestFactory.createApplicationContext(CollectorModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
};

await bootstrap();
