import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';

import type { AppConfig } from './app.config';
import type { AuthConfig } from './auth.config';
import type { CollectorConfig } from './collector.config';
import type { DbConfig } from './db.config';
import type { FeedConfig } from './feed.config';
import type { LoggerConfig } from './logger.config';
import type { RedisConfig } from './redis.config';
import type { MacroConfig } from './macro.config';
import type { SignalsConfig } from './signals.config';
import type { ThrottleConfig } from './throttle.config';
import type { VaultConfig } from './vault.config';

interface IConfigs
  extends
    AppConfig,
    AuthConfig,
    DbConfig,
    RedisConfig,
    LoggerConfig,
    ThrottleConfig,
    CollectorConfig,
    SignalsConfig,
    MacroConfig,
    VaultConfig,
    FeedConfig {}

@Injectable()
export class ConfigService {
  constructor(
    private readonly nestConfigService: NestConfigService<IConfigs, true>,
  ) {}

  get app() {
    return this.nestConfigService.get('app', { infer: true });
  }

  get db() {
    return this.nestConfigService.get('db', { infer: true });
  }

  get redis() {
    return this.nestConfigService.get('redis', { infer: true });
  }

  get logger() {
    return this.nestConfigService.get('logger', { infer: true });
  }

  get throttle() {
    return this.nestConfigService.get('throttle', { infer: true });
  }

  get collector() {
    return this.nestConfigService.get('collector', { infer: true });
  }

  get macro() {
    return this.nestConfigService.get('macro', { infer: true });
  }

  get signals() {
    return this.nestConfigService.get('signals', { infer: true });
  }

  get feed() {
    return this.nestConfigService.get('feed', { infer: true });
  }

  get auth() {
    return this.nestConfigService.get('auth', { infer: true });
  }

  get vault() {
    return this.nestConfigService.get('vault', { infer: true });
  }
}
