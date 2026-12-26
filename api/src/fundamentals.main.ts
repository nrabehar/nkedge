import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';

import { MacroCollectorModule } from '#/macro-collector';

const bootstrap = async (): Promise<void> => {
  const app = await NestFactory.createApplicationContext(MacroCollectorModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
};

await bootstrap();
