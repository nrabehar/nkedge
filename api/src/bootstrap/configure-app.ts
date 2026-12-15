import { StandardSchemaValidationPipe, VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';

import { validationException } from '@common/errors/validation.exception';
import { ConfigService } from '$config/config.service';

export const configureApp = (app: NestExpressApplication): void => {
  const config = app.get(ConfigService);

  if (config.app.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.disable('x-powered-by');
  app.use(helmet());
  app.useBodyParser('json', { limit: '512kb' });

  const origins = config.app.corsOrigins;
  app.enableCors({
    origin: origins.length > 0 ? origins : false,
    credentials: true,
  });

  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  app.useGlobalPipes(
    new StandardSchemaValidationPipe({ exceptionFactory: validationException }),
  );

  app.enableShutdownHooks();
};
