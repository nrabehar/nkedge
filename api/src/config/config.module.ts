import { Global, Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';

import appConfig from './app.config';
import authConfig from './auth.config';
import collectorConfig from './collector.config';
import { ConfigService } from './config.service';
import dbConfig from './db.config';
import feedConfig from './feed.config';
import loggerConfig from './logger.config';
import redisConfig from './redis.config';
import macroConfig from './macro.config';
import signalsConfig from './signals.config';
import throttleConfig from './throttle.config';
import vaultConfig from './vault.config';

@Global()
@Module({
  imports: [
    NestConfigModule.forRoot({
      cache: true,
      load: [
        appConfig,
        authConfig,
        dbConfig,
        redisConfig,
        loggerConfig,
        throttleConfig,
        collectorConfig,
        signalsConfig,
        macroConfig,
        vaultConfig,
        feedConfig,
      ],
    }),
  ],
  providers: [ConfigService],
  exports: [ConfigService],
})
export class ConfigModule {}
