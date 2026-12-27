import { Injectable } from '@nestjs/common';

import { PrismaService } from '@core/database';

const MAX_ERROR_LENGTH = 500;

export interface SourceState {
  lastAttemptAt: Date | null;
  lastSuccessAt: Date | null;
  failures: number;
  lastError: string | null;
  nextRunAt: Date | null;
  backfilledFrom: Date | null;
}

@Injectable()
export class SourceStateStore {
  constructor(private readonly prisma: PrismaService) {}

  async started(sourceId: string, now: Date): Promise<void> {
    await this.prisma.macroSourceState.upsert({
      where: { sourceId },
      create: { sourceId, startedAt: now },
      update: { startedAt: now },
    });
  }

  async succeeded(
    sourceId: string,
    now: Date,
    nextRunAt: Date,
    backfilledFrom?: Date,
  ): Promise<void> {
    const data = {
      lastAttemptAt: now,
      lastSuccessAt: now,
      failures: 0,
      lastError: null,
      nextRunAt,
      startedAt: null,
      ...(backfilledFrom ? { backfilledFrom } : {}),
    };
    await this.prisma.macroSourceState.upsert({
      where: { sourceId },
      create: { sourceId, ...data },
      update: data,
    });
  }

  async failed(
    sourceId: string,
    now: Date,
    error: string,
    nextRunAt: Date,
  ): Promise<void> {
    const lastError = error.slice(0, MAX_ERROR_LENGTH);
    await this.prisma.macroSourceState.upsert({
      where: { sourceId },
      create: {
        sourceId,
        lastAttemptAt: now,
        failures: 1,
        lastError,
        nextRunAt,
        startedAt: null,
      },
      update: {
        lastAttemptAt: now,
        failures: { increment: 1 },
        lastError,
        nextRunAt,
        startedAt: null,
      },
    });
  }

  async rescheduleNow(sourceId: string): Promise<void> {
    await this.prisma.macroSourceState.updateMany({
      where: { sourceId },
      data: { nextRunAt: null },
    });
  }
}
