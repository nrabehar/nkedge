import type { IncomingMessage } from 'node:http';

import { StandardSchemaValidationPipe, VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';

import { validationException } from '@common/errors/validation.exception';
import { ConfigService } from '$config/config.service';

const isJson = (request: IncomingMessage): boolean =>
  /^application\/json\b/i.test(request.headers['content-type'] ?? '');

const isWorkspace = (request: IncomingMessage): boolean =>
  request.url?.startsWith('/v1/workspace/') ?? false;

export const configureApp = (app: NestExpressApplication): void => {
  const config = app.get(ConfigService);

  if (config.app.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.disable('x-powered-by');
  app.use(helmet());
  app.useBodyParser('json', {
    limit: '4200kb',
    type: (request) => isJson(request) && isWorkspace(request),
  });
  app.useBodyParser('json', { limit: '512kb' });

  app.enableCors({
    origin: [...new Set([config.auth.publicOrigin, ...config.app.corsOrigins])],
    credentials: true,
  });

  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  app.useGlobalPipes(
    new StandardSchemaValidationPipe({ exceptionFactory: validationException }),
  );

  app.enableShutdownHooks();
};
