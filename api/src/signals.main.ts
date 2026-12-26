import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';

import { SignalEngineModule } from '#/signal-engine';

const bootstrap = async (): Promise<void> => {
  const app = await NestFactory.createApplicationContext(SignalEngineModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
};

await bootstrap();
