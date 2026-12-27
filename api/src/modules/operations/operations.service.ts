import { statfs } from 'node:fs/promises';

import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { badRequest, conflict } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import { REDIS_CLIENT } from '@core/redis';
import {
  mergeOperationsSettings,
  readOperationsSettings,
  type OperationsSettings,
  type OperationsSettingsPatch,
} from './operations-settings';
import { nextBackupAt, problemsOf, servicesOf } from './operations.logic';
import type {
  BackupView,
  OperationsView,
  StorageUse,
} from './operations.types';

const SETTINGS_ID = 1;
const SHOWN_BACKUPS = 20;

@Injectable()
export class OperationsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async overview(now = new Date()): Promise<OperationsView> {
    const [settings, beats, storage, backups] = await Promise.all([
      this.settings(),
      this.prisma.serviceBeat.findMany(),
      this.storage(),
      this.backups(),
    ]);
    const services = servicesOf(beats, settings.silentAfterSeconds, now);
    return {
      services,
      storage,
      backups,
      settings,
      nextBackupAt: nextBackupAt(backups, settings, now),
      problems: problemsOf({ services, storage, backups }, settings, now),
    };
  }

  async requestBackup(): Promise<void> {
    const settings = await this.settings();
    const waiting = await this.prisma.backup.count({
      where: { state: { in: ['requested', 'running'] } },
    });
    if (waiting > 0) throw conflict('backup_already_running');
    await this.prisma.backup.create({
      data: {
        origin: 'manual',
        withMarketHistory: settings.backupMarketHistory,
      },
    });
  }

  async update(patch: OperationsSettingsPatch): Promise<OperationsSettings> {
    const merged = mergeOperationsSettings(await this.settings(), patch);
    if (!merged) throw badRequest('invalid_operations_settings');
    await this.prisma.operationsSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, values: merged },
      update: { values: merged },
    });
    return merged;
  }

  private async settings(): Promise<OperationsSettings> {
    const row = await this.prisma.operationsSettings.findUnique({
      where: { id: SETTINGS_ID },
    });
    return readOperationsSettings(row?.values);
  }

  private async backups(): Promise<BackupView[]> {
    const rows = await this.prisma.backup.findMany({
      orderBy: { id: 'desc' },
      take: SHOWN_BACKUPS,
    });
    return rows.map(({ file, bytes, ...row }) => ({
      ...row,
      bytes: bytes === null ? null : Number(bytes),
      available: file !== null,
    }));
  }

  private async storage(): Promise<StorageUse> {
    const [disk, [database], memory] = await Promise.all([
      statfs('/'),
      this.prisma.$queryRaw<{ bytes: bigint }[]>`
        SELECT pg_database_size(current_database()) AS "bytes"`,
      this.redis.info('memory').catch(() => ''),
    ]);
    const used = /^used_memory:(\d+)/m.exec(memory)?.[1];
    return {
      diskBytes: (disk.blocks - disk.bfree + disk.bavail) * disk.bsize,
      diskFreeBytes: disk.bavail * disk.bsize,
      databaseBytes: Number(database?.bytes ?? 0n),
      memoryStoreBytes: used === undefined ? null : Number(used),
    };
  }
}
