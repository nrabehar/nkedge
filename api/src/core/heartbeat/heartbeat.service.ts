import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';

import { PrismaService } from '@core/database';
import { ConfigService } from '$config/config.service';

const BEAT_MS = 15_000;
const ALIVE_FILE = join(tmpdir(), 'nkedge-alive');

@Injectable()
export class Heartbeat implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(Heartbeat.name);
  private readonly startedAt = new Date();
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly name: string,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.app.env === 'test') return;
    void this.beat();
    this.timer = setInterval(() => void this.beat(), BEAT_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  private async beat(): Promise<void> {
    const state = {
      startedAt: this.startedAt,
      seenAt: new Date(),
      memoryBytes: process.memoryUsage.rss(),
    };
    try {
      await this.prisma.serviceBeat.upsert({
        where: { name: this.name },
        create: { name: this.name, ...state },
        update: state,
      });
      await writeFile(ALIVE_FILE, state.seenAt.toISOString());
    } catch (error) {
      this.logger.warn(`heartbeat failed: ${String(error)}`);
    }
  }
}
