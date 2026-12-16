import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';

import type { AdminConfig } from './admin.config';
import type { AppConfig } from './app.config';
import type { CollectorConfig } from './collector.config';
import type { DbConfig } from './db.config';
import type { LoggerConfig } from './logger.config';
import type { RedisConfig } from './redis.config';
import type { ThrottleConfig } from './throttle.config';
import type { VaultConfig } from './vault.config';

interface IConfigs
  extends
    AppConfig,
    DbConfig,
    RedisConfig,
    LoggerConfig,
    ThrottleConfig,
    CollectorConfig,
    VaultConfig,
    AdminConfig {}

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

  get vault() {
    return this.nestConfigService.get('vault', { infer: true });
  }

  get admin() {
    return this.nestConfigService.get('admin', { infer: true });
  }
}
