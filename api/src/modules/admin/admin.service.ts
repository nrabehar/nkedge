import { Injectable } from '@nestjs/common';

import { badRequest, conflict, notFound } from '@common/errors/api.errors';
import type { Principal } from '@core/auth/principal';
import { AuthzService } from '@core/authz/authz.service';
import { PLATFORM_ID } from '@core/authz/nkedge-model';
import { PrismaService } from '@core/database/prisma.service';
import { VaultService } from '@core/vault/vault.service';
import { ConfigService } from '$config/config.service';
import { Prisma } from '$prisma/client';
import { resolutionSchema, stepMs } from '#/market-data/market-data.types';
import {
  collectableResolutions,
  liveResolutions,
  type ProviderDescriptor,
  type ProviderDescriptorView,
} from '#/market-data/providers/provider-descriptor';
import { ProviderError } from '#/market-data/providers/provider-error';
import type { MarketDataProvider } from '#/market-data/providers/market-data-provider';
import { ProviderRegistry } from '#/market-data/providers/provider-registry.service';
import { collectionWindow } from '#/collector/retention';
import { storedSize } from '#/collector/stored-size';
import {
  matchSymbols,
  missingFields,
  plainSecretFields,
  liveStatus,
  secretNames,
  targetChanges,
  targetRows,
  targetStatus,
  unknownFields,
  unsupportedResolutions,
  type CoverageSummary,
} from './admin.logic';
import type {
  CreateSource,
  CreateTargets,
  UpdateSource,
  UpdateTarget,
  UpdateTargets,
  Budgets,
} from './admin.schemas';
import { MAX_BUDGET_BYTES, MIN_BUDGET_BYTES } from './admin.schemas';
import type {
  ConnectionResult,
  InstrumentView,
  RegisterResult,
  RemoteInstrument,
  SecretView,
  SignalView,
  SourceView,
  StorageView,
  TargetView,
} from './admin.types';

const PROBE_STEPS = 3;
const UNIQUE_VIOLATION = 'P2002';
const NOT_FOUND = 'P2025';

const isPrismaError = (error: unknown, code: string): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

const asConfig = (value: unknown): Record<string, string> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, String(item)]),
      )
    : {};

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: VaultService,
    private readonly registry: ProviderRegistry,
    private readonly config: ConfigService,
    private readonly authz: AuthzService,
  ) {}

  private async visible(
    principal: Principal,
    type: string,
    ids: string[],
    permission: string,
  ): Promise<Set<string>> {
    if (
      await this.authz.check(principal, 'platform', PLATFORM_ID, 'view_monitor')
    ) {
      return new Set(ids);
    }
    return this.authz.filter(principal, type, ids, permission);
  }

  async sources(principal: Principal): Promise<SourceView[]> {
    const views = await this.sourceViews();
    const allowed = await this.visible(
      principal,
      'data_source',
      views.map((view) => view.id),
      'edit',
    );
    return views.filter((view) => allowed.has(view.id));
  }

  private async sourceViews(): Promise<SourceView[]> {
    const [rows, instruments] = await Promise.all([
      this.prisma.dataSource.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.instrument.findMany({ select: { sourceId: true } }),
    ]);
    const counts = new Map<string, number>();
    for (const item of instruments) {
      counts.set(item.sourceId, (counts.get(item.sourceId) ?? 0) + 1);
    }
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      provider: row.provider,
      config: asConfig(row.config),
      enabled: row.enabled,
      instruments: counts.get(row.id) ?? 0,
      updatedAt: row.updatedAt,
    }));
  }

  async createSource(
    input: CreateSource,
    principal: Principal,
  ): Promise<SourceView> {
    const descriptor = this.descriptorOf(input.provider);
    this.checkConfig(descriptor, input.config);
    await this.checkSecretsExist(input.config);
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.dataSource.create({
          data: {
            name: input.name,
            provider: input.provider,
            environment: '',
            config: input.config,
            enabled: input.enabled,
          },
        });
        if (principal.type !== 'dev') {
          await this.authz.write(
            {
              objectType: 'data_source',
              objectId: created.id,
              relation: 'owner',
              subjectType: principal.type,
              subjectId: principal.id,
            },
            principal.id,
            tx,
          );
        }
        return created;
      });
      return this.sourceView(row.id);
    } catch (error) {
      if (isPrismaError(error, UNIQUE_VIOLATION)) {
        throw conflict('source_name_taken');
      }
      throw error;
    }
  }

  async updateSource(id: string, patch: UpdateSource): Promise<SourceView> {
    const current = await this.source(id);
    if (patch.config) {
      this.checkConfig(this.descriptorOf(current.provider), patch.config);
      await this.checkSecretsExist(patch.config);
    }
    try {
      await this.prisma.dataSource.update({
        where: { id },
        data: {
          ...(patch.name === undefined ? {} : { name: patch.name }),
          ...(patch.config === undefined ? {} : { config: patch.config }),
          ...(patch.enabled === undefined ? {} : { enabled: patch.enabled }),
        },
      });
    } catch (error) {
      if (isPrismaError(error, UNIQUE_VIOLATION)) {
        throw conflict('source_name_taken');
      }
      throw error;
    }
    return this.sourceView(id);
  }

  async deleteSource(id: string): Promise<void> {
    await this.source(id);
    const instruments = await this.prisma.instrument.count({
      where: { sourceId: id },
    });
    if (instruments > 0) throw conflict('source_has_instruments');
    await this.prisma.$transaction(async (tx) => {
      await tx.dataSource.delete({ where: { id } });
      await this.authz.forgetObject('data_source', id, tx);
    });
  }

  async testSource(id: string): Promise<ConnectionResult> {
    try {
      await this.withProvider(id, (provider) => provider.testConnection());
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : String(error),
      };
    }
  }

  providers(): ProviderDescriptorView[] {
    return this.registry.descriptors();
  }

  async detectResolutions(id: string, symbol: string): Promise<string[]> {
    const row = await this.source(id);
    const descriptor = this.descriptorOf(row.provider);
    return this.withProvider(id, async (provider) => {
      const accepted: string[] = [];
      const now = Date.now();
      for (const { code } of descriptor.resolutions) {
        const span = stepMs(code) * PROBE_STEPS;
        try {
          const probe = provider.candles({
            symbol,
            resolution: code,
            from: new Date(now - span),
            to: new Date(now),
          });
          await probe.next();
          await probe.return(undefined);
          accepted.push(code);
        } catch (error) {
          if (!(error instanceof ProviderError) || error.kind !== 'rejected') {
            throw error;
          }
        }
      }
      return accepted;
    });
  }

  async remoteInstruments(
    id: string,
    query: string | undefined,
  ): Promise<RemoteInstrument[]> {
    const remote = await this.withProvider(id, (provider) =>
      provider.listInstruments(query),
    );
    const known = await this.prisma.instrument.findMany({
      where: { sourceId: id },
      select: { symbol: true },
    });
    const registered = new Set(known.map((row) => row.symbol));
    return remote.map((item) => ({
      ...item,
      registered: registered.has(item.symbol),
    }));
  }

  async registerInstruments(
    id: string,
    symbols: readonly string[],
  ): Promise<RegisterResult> {
    const found: {
      symbol: string;
      name: string;
      type: string;
      tradeable: boolean;
    }[] = [];
    const missing: string[] = [];
    await this.withProvider(id, async (provider) => {
      for (const symbol of symbols) {
        const result = matchSymbols(
          [symbol],
          await provider.listInstruments(symbol),
        );
        found.push(...result.found);
        missing.push(...result.missing);
      }
    });
    const descriptor = this.descriptorOf((await this.source(id)).provider);
    const instrumentIds: string[] = [];
    for (const item of found) {
      const row = await this.prisma.instrument.upsert({
        where: { sourceId_symbol: { sourceId: id, symbol: item.symbol } },
        create: { sourceId: id, ...item },
        update: { name: item.name, type: item.type, tradeable: item.tradeable },
      });
      instrumentIds.push(row.id);
    }
    if (instrumentIds.length > 0) {
      await this.prisma.collectionTarget.createMany({
        data: targetRows(
          instrumentIds,
          collectableResolutions(descriptor),
          new Date(0),
        ),
        skipDuplicates: true,
      });
    }
    return { registered: found.map((item) => item.symbol), missing };
  }

  async deleteInstrument(id: string): Promise<void> {
    const found = await this.prisma.instrument.findUnique({ where: { id } });
    if (!found) throw notFound('instrument_not_found');
    await this.prisma.$transaction([
      this.prisma.candle.deleteMany({ where: { instrumentId: id } }),
      this.prisma.coverage.deleteMany({ where: { instrumentId: id } }),
      this.prisma.collectionTarget.deleteMany({ where: { instrumentId: id } }),
      this.prisma.relationship.deleteMany({
        where: {
          OR: [
            { objectType: 'instrument', objectId: id },
            { subjectType: 'instrument', subjectId: id },
          ],
        },
      }),
      this.prisma.instrument.delete({ where: { id } }),
    ]);
  }

  async instruments(principal: Principal): Promise<InstrumentView[]> {
    const all = await this.prisma.instrument.findMany({
      include: { source: { select: { name: true } } },
      orderBy: [{ symbol: 'asc' }],
    });
    const allowed = await this.visible(
      principal,
      'instrument',
      all.map((row) => row.id),
      'manage',
    );
    return all
      .filter((row) => allowed.has(row.id))
      .map((row) => ({
        id: row.id,
        symbol: row.symbol,
        name: row.name,
        type: row.type,
        source: row.source.name,
        tradeable: row.tradeable,
      }));
  }

  async secrets(principal: Principal): Promise<SecretView[]> {
    const rows = await this.prisma.secret.findMany({
      orderBy: { name: 'asc' },
      select: { name: true, hint: true, updatedAt: true },
    });
    const allowed = await this.authz.filter(
      principal,
      'secret',
      rows.map((row) => row.name),
      'view',
    );
    return rows.filter((row) => allowed.has(row.name));
  }

  async saveSecret(name: string, value: string): Promise<SecretView> {
    await this.vault.save(name, value);
    const row = await this.prisma.secret.findUnique({
      where: { name },
      select: { name: true, hint: true, updatedAt: true },
    });
    if (!row) throw notFound('secret_not_found', name);
    return row;
  }

  async deleteSecret(name: string): Promise<void> {
    const sources = await this.prisma.dataSource.findMany({
      select: { name: true, config: true },
    });
    const users = sources.filter((item) =>
      secretNames(item.config).includes(name),
    );
    if (users.length > 0) {
      throw conflict(
        'secret_in_use',
        users.map((item) => item.name).join(', '),
      );
    }
    try {
      await this.prisma.secret.delete({ where: { name } });
    } catch (error) {
      if (isPrismaError(error, NOT_FOUND))
        throw notFound('secret_not_found', name);
      throw error;
    }
  }

  async storage(): Promise<StorageView> {
    return {
      ...(await storedSize(this.prisma)),
      minBudget: MIN_BUDGET_BYTES,
      maxBudget: MAX_BUDGET_BYTES,
    };
  }

  async signals(bars: number): Promise<SignalView[]> {
    const rows = await this.prisma.$queryRaw<
      { id: string; closes: string[] }[]
    >`
      SELECT t."id", array_agg(c."close"::text ORDER BY c."time") AS "closes"
      FROM "collection"."targets" t
      CROSS JOIN LATERAL (
        SELECT "time", ("bid_close" + "ask_close") / 2 AS "close"
        FROM "market"."candles"
        WHERE "instrument_id" = t."instrument_id" AND "resolution" = t."resolution"
        ORDER BY "time" DESC
        LIMIT ${bars}
      ) c
      GROUP BY t."id"`;
    return rows.map((row) => ({ id: row.id, closes: row.closes.map(Number) }));
  }

  async targets(): Promise<TargetView[]> {
    const { bytesPerBar } = await storedSize(this.prisma);
    const [rows, intervals] = await Promise.all([
      this.prisma.collectionTarget.findMany({
        include: { instrument: { include: { source: true, budget: true } } },
        orderBy: [{ createdAt: 'asc' }],
      }),
      this.prisma.coverage.findMany({
        select: {
          instrumentId: true,
          resolution: true,
          fromAt: true,
          toAt: true,
        },
      }),
    ]);
    const coverage = new Map<string, CoverageSummary>();
    for (const item of intervals) {
      const key = `${item.instrumentId}:${item.resolution}`;
      const known = coverage.get(key);
      coverage.set(key, {
        intervals: (known?.intervals ?? 0) + 1,
        firstFrom:
          known && known.firstFrom < item.fromAt
            ? known.firstFrom
            : item.fromAt,
        lastTo: known && known.lastTo > item.toAt ? known.lastTo : item.toAt,
      });
    }
    const now = Date.now();
    const cycleMs = this.config.collector.intervalMs;
    return rows.flatMap((row) => {
      const resolution = resolutionSchema.safeParse(row.resolution);
      if (!resolution.success) return [];
      const descriptor = this.registry.descriptor(
        row.instrument.source.provider,
      );
      const live =
        descriptor !== undefined &&
        liveResolutions(descriptor).includes(resolution.data);
      const status = live
        ? liveStatus(
            {
              enabled: row.enabled,
              sourceEnabled: row.instrument.source.enabled,
              storedFrom: row.storedFrom,
              storedTo: row.storedTo,
            },
            now,
          )
        : targetStatus(
            {
              enabled: row.enabled,
              sourceEnabled: row.instrument.source.enabled,
              resolution: resolution.data,
              since: collectionWindow(row).since,
              coverage: coverage.get(`${row.instrumentId}:${row.resolution}`),
            },
            now,
            cycleMs,
          );
      return [
        {
          id: row.id,
          instrumentId: row.instrumentId,
          symbol: row.instrument.symbol,
          source: row.instrument.source.name,
          resolution: resolution.data,
          live,
          since: row.since,
          enabled: row.enabled,
          ...status,
          budgetBytes: row.instrument.budget
            ? Number(row.instrument.budget.maxBytes)
            : undefined,
          retainedFrom: row.retainedFrom ?? undefined,
          storedBars: row.storedBars,
          storedBytes: Math.round(row.storedBars * bytesPerBar),
          storedFrom: row.storedFrom ?? undefined,
          storedTo: row.storedTo ?? undefined,
          measuredAt: row.measuredAt ?? undefined,
        },
      ];
    });
  }

  async createTargets(input: CreateTargets): Promise<{ created: number }> {
    const found = await this.prisma.instrument.count({
      where: { id: { in: input.instrumentIds } },
    });
    if (found !== new Set(input.instrumentIds).size) {
      throw notFound('instrument_not_found');
    }
    const instruments = await this.prisma.instrument.findMany({
      where: { id: { in: input.instrumentIds } },
      select: { symbol: true, source: { select: { provider: true } } },
    });
    for (const instrument of instruments) {
      const unsupported = unsupportedResolutions(
        this.descriptorOf(instrument.source.provider),
        input.resolutions,
      );
      if (unsupported.length > 0) {
        throw badRequest(
          'resolution_not_supported',
          `${instrument.symbol}: ${unsupported.join(', ')}`,
        );
      }
    }
    const result = await this.prisma.collectionTarget.createMany({
      data: targetRows(input.instrumentIds, input.resolutions, input.since),
      skipDuplicates: true,
    });
    return { created: result.count };
  }

  async updateTarget(id: string, patch: UpdateTarget): Promise<void> {
    try {
      await this.prisma.collectionTarget.update({
        where: { id },
        data: targetChanges(patch),
      });
    } catch (error) {
      if (isPrismaError(error, NOT_FOUND)) throw notFound('target_not_found');
      throw error;
    }
  }

  async updateTargets(input: UpdateTargets): Promise<{ updated: number }> {
    const result = await this.prisma.collectionTarget.updateMany({
      where: { id: { in: input.ids } },
      data: targetChanges(input.patch),
    });
    if (result.count !== new Set(input.ids).size) {
      throw notFound('target_not_found');
    }
    return { updated: result.count };
  }

  async setBudgets(input: Budgets): Promise<{ updated: number }> {
    const ids = [...new Set(input.instrumentIds)];
    const found = await this.prisma.instrument.count({
      where: { id: { in: ids } },
    });
    if (found !== ids.length) throw notFound('instrument_not_found');
    const { maxBytes } = input;
    await this.prisma.$transaction(async (tx) => {
      if (maxBytes === null) {
        await tx.collectionBudget.deleteMany({
          where: { instrumentId: { in: ids } },
        });
      } else {
        for (const instrumentId of ids) {
          await tx.collectionBudget.upsert({
            where: { instrumentId },
            create: { instrumentId, maxBytes: BigInt(maxBytes) },
            update: { maxBytes: BigInt(maxBytes) },
          });
        }
      }
      await tx.collectionTarget.updateMany({
        where: { instrumentId: { in: ids } },
        data: { measuredAt: null },
      });
    });
    return { updated: ids.length };
  }

  async deleteTarget(id: string): Promise<void> {
    try {
      await this.prisma.collectionTarget.delete({ where: { id } });
    } catch (error) {
      if (isPrismaError(error, NOT_FOUND)) throw notFound('target_not_found');
      throw error;
    }
  }

  private descriptorOf(type: string): ProviderDescriptor {
    const descriptor = this.registry.descriptor(type);
    if (!descriptor) throw badRequest('unknown_provider', type);
    return descriptor;
  }

  private checkConfig(
    descriptor: ProviderDescriptor,
    config: Record<string, string>,
  ): void {
    const unknown = unknownFields(descriptor, config);
    if (unknown.length > 0) {
      throw badRequest('unknown_fields', unknown.join(', '));
    }
    const missing = missingFields(descriptor, config);
    if (missing.length > 0) {
      throw badRequest('missing_credentials', missing.join(', '));
    }
    const plain = plainSecretFields(descriptor, config);
    if (plain.length > 0) {
      throw badRequest('credentials_must_use_vault', plain.join(', '));
    }
  }

  private async checkSecretsExist(
    config: Record<string, string>,
  ): Promise<void> {
    const names = secretNames(config);
    if (names.length === 0) return;
    const rows = await this.prisma.secret.findMany({
      where: { name: { in: names } },
      select: { name: true },
    });
    const known = new Set(rows.map((row) => row.name));
    const unknown = names.filter((item) => !known.has(item));
    if (unknown.length > 0) {
      throw badRequest('unknown_secret', unknown.join(', '));
    }
  }

  private async source(id: string) {
    const row = await this.prisma.dataSource.findUnique({ where: { id } });
    if (!row) throw notFound('source_not_found');
    return row;
  }

  private async sourceView(id: string): Promise<SourceView> {
    const view = (await this.sourceViews()).find((item) => item.id === id);
    if (!view) throw notFound('source_not_found');
    return view;
  }

  private async withProvider<T>(
    id: string,
    use: (provider: MarketDataProvider) => Promise<T>,
  ): Promise<T> {
    const row = await this.source(id);
    const resolved = asConfig(await this.vault.resolve(row.config));
    const provider = this.registry.create(row.provider, {
      ...resolved,
    });
    try {
      return await use(provider);
    } finally {
      await provider.dispose();
    }
  }
}
