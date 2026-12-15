import { Global, Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';

import appConfig from './app.config';
import { ConfigService } from './config.service';
import dbConfig from './db.config';
import loggerConfig from './logger.config';
import redisConfig from './redis.config';
import throttleConfig from './throttle.config';

@Global()
@Module({
  imports: [
    NestConfigModule.forRoot({
      cache: true,
      load: [appConfig, dbConfig, redisConfig, loggerConfig, throttleConfig],
    }),
  ],
  providers: [ConfigService],
  exports: [ConfigService],
})
export class ConfigModule {}
