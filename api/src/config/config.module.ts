import { Global, Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';

import adminConfig from './admin.config';
import appConfig from './app.config';
import collectorConfig from './collector.config';
import { ConfigService } from './config.service';
import dbConfig from './db.config';
import loggerConfig from './logger.config';
import redisConfig from './redis.config';
import throttleConfig from './throttle.config';
import vaultConfig from './vault.config';

@Global()
@Module({
  imports: [
    NestConfigModule.forRoot({
      cache: true,
      load: [
        appConfig,
        dbConfig,
        redisConfig,
        loggerConfig,
        throttleConfig,
        collectorConfig,
        vaultConfig,
        adminConfig,
      ],
    }),
  ],
  providers: [ConfigService],
  exports: [ConfigService],
})
export class ConfigModule {}
