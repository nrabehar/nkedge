import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { PrismaService } from '@core/database';
import type { Prisma } from '$prisma/client';
import type { StoredReactions } from './economy/economy.types';
import type { MarketLinkSet, MarketProfile } from './profile/profile.types';
import type { StoredSnapshot } from './snapshot/snapshot.types';

const VERSION = 1;
const LINKS_ID = 1;

interface Stored<Values> {
  computedAt: Date;
  rules: string;
  values: Values;
}

const envelope = z.object({
  version: z.literal(VERSION),
  rules: z.string(),
  data: z.unknown(),
});

const pack = (data: object, rules: string): Prisma.InputJsonObject => ({
  version: VERSION,
  rules,
  data: data as Prisma.InputJsonObject,
});

const unpack = <Values>(row: {
  computedAt: Date;
  values: unknown;
}): Stored<Values> | undefined => {
  const found = envelope.safeParse(row.values);
  return found.success
    ? {
        computedAt: row.computedAt,
        rules: found.data.rules,
        values: found.data.data as Values,
      }
    : undefined;
};

const mapOf = <Values>(
  rows: readonly { instrumentId: string; computedAt: Date; values: unknown }[],
): Map<string, Stored<Values>> =>
  new Map(
    rows.flatMap((row) => {
      const stored = unpack<Values>(row);
      return stored ? [[row.instrumentId, stored] as const] : [];
    }),
  );

const among = (
  ids: readonly string[] | undefined,
): { where: { instrumentId?: { in: string[] } } } => ({
  where: ids ? { instrumentId: { in: [...ids] } } : {},
});

@Injectable()
export class InsightStore {
  constructor(private readonly prisma: PrismaService) {}

  async snapshots(
    ids?: readonly string[],
  ): Promise<Map<string, Stored<StoredSnapshot>>> {
    return mapOf(await this.prisma.marketSnapshot.findMany(among(ids)));
  }

  async profiles(
    ids?: readonly string[],
  ): Promise<Map<string, Stored<MarketProfile>>> {
    return mapOf(await this.prisma.marketProfile.findMany(among(ids)));
  }

  async reactions(
    ids?: readonly string[],
  ): Promise<Map<string, Stored<StoredReactions>>> {
    return mapOf(await this.prisma.releaseReaction.findMany(among(ids)));
  }

  async links(): Promise<Stored<MarketLinkSet> | undefined> {
    const row = await this.prisma.marketLinks.findUnique({
      where: { id: LINKS_ID },
    });
    return row ? unpack(row) : undefined;
  }

  async saveSnapshot(
    instrumentId: string,
    values: StoredSnapshot,
    computedAt: Date,
  ): Promise<void> {
    const data = { computedAt, values: pack(values, '') };
    await this.prisma.marketSnapshot.upsert({
      where: { instrumentId },
      create: { instrumentId, ...data },
      update: data,
    });
  }

  async saveProfile(
    instrumentId: string,
    values: MarketProfile,
    rules: string,
    computedAt: Date,
  ): Promise<void> {
    const data = { computedAt, values: pack(values, rules) };
    await this.prisma.marketProfile.upsert({
      where: { instrumentId },
      create: { instrumentId, ...data },
      update: data,
    });
  }

  async saveReactions(
    instrumentId: string,
    values: StoredReactions,
    rules: string,
    computedAt: Date,
  ): Promise<void> {
    const data = { computedAt, values: pack(values, rules) };
    await this.prisma.releaseReaction.upsert({
      where: { instrumentId },
      create: { instrumentId, ...data },
      update: data,
    });
  }

  async saveLinks(
    values: MarketLinkSet,
    rules: string,
    computedAt: Date,
  ): Promise<void> {
    const data = { computedAt, values: pack(values, rules) };
    await this.prisma.marketLinks.upsert({
      where: { id: LINKS_ID },
      create: { id: LINKS_ID, ...data },
      update: data,
    });
  }
}
