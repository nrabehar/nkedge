import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { PrismaService } from '@core/database';
import type { Driver } from './bias-dataset';
import { FACTORS, type Factor } from './bias-settings';
import type { FactorValues } from './subject-factors';
import type { FoldResult, ValidationResult } from './validation';

export interface SubjectSnapshot {
  subject: string;
  factors: FactorValues;
  drivers: Driver[];
}

export interface StoredSnapshot extends SubjectSnapshot {
  computedAt: Date;
  score: number;
}

export interface StoredValidation extends Omit<ValidationResult, 'folds'> {
  factor: string;
  horizonMinutes: number;
  computedAt: Date;
  folds: FoldResult[];
}

const isFactor = (value: string): value is Factor =>
  (FACTORS as readonly string[]).includes(value);

const readFactors = (value: unknown): FactorValues => {
  if (typeof value !== 'object' || value === null) return {};
  const result: FactorValues = {};
  for (const [key, entry] of Object.entries(value)) {
    if (isFactor(key) && typeof entry === 'number') result[key] = entry;
  }
  return result;
};

const driversSchema = z
  .array(
    z.object({
      factor: z.string(),
      title: z.string(),
      at: z.string(),
      value: z.number(),
    }),
  )
  .catch([]);

const foldsSchema = z
  .array(
    z.object({
      from: z.string(),
      to: z.string(),
      samples: z.number(),
      ic: z.number(),
    }),
  )
  .catch([]);

const readDrivers = (value: unknown): Driver[] => driversSchema.parse(value);

const readFolds = (value: unknown): FoldResult[] => foldsSchema.parse(value);

@Injectable()
export class BiasStore {
  constructor(private readonly prisma: PrismaService) {}

  async saveSnapshot(
    computedAt: Date,
    rows: readonly (SubjectSnapshot & { score: number })[],
  ): Promise<void> {
    if (rows.length === 0) return;
    await this.prisma.biasSnapshot.createMany({
      data: rows.map((row) => ({
        computedAt,
        subject: row.subject,
        score: row.score,
        factors: row.factors,
        drivers: row.drivers.map((driver) => ({ ...driver })),
      })),
    });
  }

  async latest(): Promise<StoredSnapshot[]> {
    const newest = await this.prisma.biasSnapshot.findFirst({
      orderBy: { computedAt: 'desc' },
      select: { computedAt: true },
    });
    if (!newest) return [];
    const rows = await this.prisma.biasSnapshot.findMany({
      where: { computedAt: newest.computedAt },
      orderBy: { subject: 'asc' },
    });
    return rows.map((row) => ({
      subject: row.subject,
      computedAt: row.computedAt,
      score: row.score,
      factors: readFactors(row.factors),
      drivers: readDrivers(row.drivers),
    }));
  }

  async history(
    subject: string,
    from: Date,
    to: Date,
    limit: number,
  ): Promise<StoredSnapshot[]> {
    const rows = await this.prisma.biasSnapshot.findMany({
      where: { subject, computedAt: { gte: from, lte: to } },
      orderBy: { computedAt: 'desc' },
      take: limit,
    });
    return rows.toReversed().map((row) => ({
      subject: row.subject,
      computedAt: row.computedAt,
      score: row.score,
      factors: readFactors(row.factors),
      drivers: [],
    }));
  }

  async prune(before: Date): Promise<number> {
    const { count } = await this.prisma.biasSnapshot.deleteMany({
      where: { computedAt: { lt: before } },
    });
    return count;
  }

  async saveValidations(rows: readonly StoredValidation[]): Promise<void> {
    await this.prisma.$transaction(
      rows.map((row) =>
        this.prisma.biasValidation.upsert({
          where: {
            factor_horizonMinutes: {
              factor: row.factor,
              horizonMinutes: row.horizonMinutes,
            },
          },
          create: { ...row, folds: row.folds.map((fold) => ({ ...fold })) },
          update: { ...row, folds: row.folds.map((fold) => ({ ...fold })) },
        }),
      ),
    );
  }

  async validations(): Promise<StoredValidation[]> {
    const rows = await this.prisma.biasValidation.findMany({
      orderBy: [{ factor: 'asc' }, { horizonMinutes: 'asc' }],
    });
    return rows.map((row) => ({ ...row, folds: readFolds(row.folds) }));
  }

  async passedFactors(horizonMinutes: number): Promise<Set<Factor>> {
    const rows = await this.prisma.biasValidation.findMany({
      where: { horizonMinutes, passed: true },
      select: { factor: true },
    });
    return new Set(rows.map((row) => row.factor).filter(isFactor));
  }

  async lastValidatedAt(): Promise<Date | undefined> {
    const row = await this.prisma.biasValidation.findFirst({
      orderBy: { computedAt: 'desc' },
      select: { computedAt: true },
    });
    return row?.computedAt;
  }
}
