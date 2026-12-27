import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { secretNames } from '@common/config-fields';
import { badRequest, conflict, notFound } from '@common/errors/api.errors';
import {
  isMissingRecord,
  isUniqueViolation,
  PrismaService,
} from '@core/database';
import { VaultService } from '@core/vault';
import { aiLimitsSchema, readAiLimits, type AiLimits } from './ai-limits';
import { AI_KINDS } from './ai-types';
import { listModels } from './ai-models';
import { probeModel } from './ai-probe';
import { DEFAULT_STATS, headroom, slotsFor } from './ai-ranking';
import { AI_PURPOSES, purposeSettings, withoutProvider } from './ai-settings';
import { AiSettingsService } from './ai-settings.service';
import { strategyOf, type AiStrategy } from './ai-strategy';
import { ProviderStatsService } from './provider-stats.service';
import { UsageMeter } from './usage-meter.service';

const DAY_MS = 86_400_000;
const SECRET_REFERENCE = /^\{\{secret:[A-Za-z0-9_.-]+\}\}$/;

const fields = {
  name: z.string().trim().min(1).max(100),
  kind: z.enum(AI_KINDS),
  baseUrl: z
    .url({ protocol: /^https$/ })
    .max(500)
    .nullable(),
  model: z.string().trim().min(1).max(200),
  apiKey: z.string().regex(SECRET_REFERENCE, 'use a vault secret reference'),
  account: z.string().trim().min(1).max(100),
  limits: aiLimitsSchema,
  enabled: z.boolean(),
};

export const createProviderSchema = z.object({
  ...fields,
  baseUrl: fields.baseUrl.default(null),
  limits: fields.limits.default({}),
  enabled: fields.enabled.default(true),
});
export type CreateProvider = z.infer<typeof createProviderSchema>;

export const modelsRequestSchema = z.object({
  kind: fields.kind,
  baseUrl: fields.baseUrl.default(null),
  apiKey: z.string().trim().min(1).max(1000),
});
export type ModelsRequest = z.infer<typeof modelsRequestSchema>;

export const updateProviderSchema = z
  .object(fields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'at least one field is required',
  });
export type UpdateProvider = z.infer<typeof updateProviderSchema>;

export const probeRequestSchema = z.object({
  kind: fields.kind,
  baseUrl: fields.baseUrl.default(null),
  model: fields.model,
  apiKey: z.string().trim().min(1).max(1000),
});
export type ProbeRequest = z.infer<typeof probeRequestSchema>;

interface ProviderUsage {
  calls: number;
  failures: number;
  inputTokens: number;
  outputTokens: number;
}

export interface ProviderView {
  id: string;
  name: string;
  kind: string;
  baseUrl: string | null;
  model: string;
  apiKey: string;
  account: string;
  limits: AiLimits;
  enabled: boolean;
  cooldownUntil: string | null;
  lastError: string | null;
  sharedAccount: boolean;
  usage: ProviderUsage;
  live: ProviderLive;
}

interface ProviderLive {
  inFlight: number;
  slots: number;
  latencyMs: number;
  reliability: number;
  agreement: number;
  headroom: number;
}

export interface CallView {
  id: string;
  provider: string;
  purpose: string;
  role: string;
  status: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  error: string | null;
  at: string;
}

const usageOf = (
  calls: readonly {
    status: string;
    inputTokens: number;
    outputTokens: number;
  }[],
): ProviderUsage => ({
  calls: calls.length,
  failures: calls.filter(
    (call) => call.status !== 'ok' && call.status !== 'cancelled',
  ).length,
  inputTokens: calls.reduce((sum, call) => sum + call.inputTokens, 0),
  outputTokens: calls.reduce((sum, call) => sum + call.outputTokens, 0),
});

export interface PurposeUsage extends ProviderUsage {
  purpose: string;
  lastAt: string;
  strategy: AiStrategy;
  hedges: number;
  retries: number;
}

@Injectable()
export class AiProvidersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: VaultService,
    private readonly stats: ProviderStatsService,
    private readonly meter: UsageMeter,
    private readonly settings: AiSettingsService,
  ) {}

  async list(): Promise<ProviderView[]> {
    const since = new Date(Date.now() - DAY_MS);
    const [rows, calls] = await Promise.all([
      this.prisma.aiProvider.findMany({
        orderBy: { name: 'asc' },
      }),
      this.prisma.aiCall.findMany({
        where: { at: { gte: since } },
        select: {
          providerId: true,
          status: true,
          inputTokens: true,
          outputTokens: true,
        },
      }),
    ]);
    const settings = await this.settings.current();
    const live = await this.stats.read(rows.map((row) => row.id));
    const usage = new Map(
      await Promise.all(
        [...new Set(rows.map((row) => row.account))].map(
          async (account) =>
            [account, await this.meter.usage(account)] as const,
        ),
      ),
    );
    const perAccount = new Map<string, number>();
    for (const row of rows) {
      const key = `${row.kind}|${row.account.toLowerCase()}`;
      perAccount.set(key, (perAccount.get(key) ?? 0) + 1);
    }
    return rows.map((row) => {
      const limits = readAiLimits(row.limits);
      const stats = live.get(row.id) ?? DEFAULT_STATS;
      const accountUsage = usage.get(row.account);
      return {
        id: row.id,
        name: row.name,
        kind: row.kind,
        baseUrl: row.baseUrl,
        model: row.model,
        apiKey: row.apiKey,
        account: row.account,
        limits,
        enabled: row.enabled,
        cooldownUntil: row.cooldownUntil?.toISOString() ?? null,
        lastError: row.lastError,
        sharedAccount:
          (perAccount.get(`${row.kind}|${row.account.toLowerCase()}`) ?? 0) > 1,
        usage: usageOf(calls.filter((call) => call.providerId === row.id)),
        live: {
          inFlight: stats.inFlight,
          slots: slotsFor(limits, settings),
          latencyMs: Math.round(stats.latencyMs),
          reliability: stats.reliability,
          agreement: stats.agreement,
          headroom: accountUsage ? headroom(accountUsage, limits) : 1,
        },
      };
    });
  }

  async probe(input: ProbeRequest): Promise<void> {
    const { requestTimeoutSeconds } = await this.settings.current();
    await probeModel({
      kind: input.kind,
      baseUrl: input.baseUrl,
      model: input.model,
      apiKey: await this.keyOf(input.apiKey),
      timeoutMs: requestTimeoutSeconds * 1000,
    });
  }

  private async keyOf(given: string): Promise<string> {
    const apiKey = SECRET_REFERENCE.test(given)
      ? await this.vault.resolve(given)
      : given;
    if (typeof apiKey !== 'string') throw badRequest('unknown_secret');
    return apiKey;
  }

  async models(input: ModelsRequest): Promise<string[]> {
    const apiKey = await this.keyOf(input.apiKey);
    return listModels({ kind: input.kind, baseUrl: input.baseUrl, apiKey });
  }

  async purposes(): Promise<PurposeUsage[]> {
    const settings = await this.settings.current();
    const calls = await this.prisma.aiCall.findMany({
      where: { at: { gte: new Date(Date.now() - DAY_MS) } },
      select: {
        purpose: true,
        role: true,
        status: true,
        inputTokens: true,
        outputTokens: true,
        at: true,
      },
      orderBy: { at: 'desc' },
    });
    const purposes = [
      ...new Set([...AI_PURPOSES, ...calls.map((call) => call.purpose)]),
    ].toSorted();
    return purposes.map((purpose) => {
      const mine = calls.filter((call) => call.purpose === purpose);
      return {
        purpose,
        ...usageOf(mine),
        lastAt: mine[0]?.at.toISOString() ?? '',
        strategy: strategyOf(purposeSettings(settings, purpose)),
        hedges: mine.filter((call) => call.role === 'hedge').length,
        retries: mine.filter((call) => call.role === 'retry').length,
      };
    });
  }

  async calls(limit: number, purpose?: string): Promise<CallView[]> {
    const rows = await this.prisma.aiCall.findMany({
      where: purpose ? { purpose } : {},
      orderBy: { at: 'desc' },
      take: limit,
      include: { provider: { select: { name: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      provider: row.provider.name,
      purpose: row.purpose,
      role: row.role,
      status: row.status,
      inputTokens: row.inputTokens,
      outputTokens: row.outputTokens,
      latencyMs: row.latencyMs,
      error: row.error,
      at: row.at.toISOString(),
    }));
  }

  async create(input: CreateProvider): Promise<string> {
    await this.requireSecret(input.apiKey);
    await this.probe(input);
    try {
      const row = await this.prisma.aiProvider.create({
        data: input,
        select: { id: true },
      });
      return row.id;
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('provider_name_taken');
      throw error;
    }
  }

  async update(id: string, input: UpdateProvider): Promise<void> {
    if (input.apiKey) await this.requireSecret(input.apiKey);
    const changed = await this.connectionChange(id, input);
    if (changed) await this.probe(changed);
    try {
      await this.prisma.aiProvider.update({
        where: { id },
        data: { ...input, cooldownUntil: null, lastError: null },
      });
      if (changed) await this.stats.forget(id);
    } catch (error) {
      if (isMissingRecord(error)) throw notFound('ai_provider_not_found');
      if (isUniqueViolation(error)) throw conflict('provider_name_taken');
      throw error;
    }
  }

  async remove(id: string): Promise<void> {
    try {
      await this.prisma.aiProvider.delete({ where: { id } });
      await this.settings.update({
        purposes: withoutProvider(await this.settings.current(), id),
      });
    } catch (error) {
      if (isMissingRecord(error)) throw notFound('ai_provider_not_found');
      throw error;
    }
  }

  private async connectionChange(
    id: string,
    input: UpdateProvider,
  ): Promise<ProbeRequest | undefined> {
    const row = await this.prisma.aiProvider.findUnique({ where: { id } });
    if (!row) throw notFound('ai_provider_not_found');
    const kind = fields.kind.safeParse(input.kind ?? row.kind).data;
    if (!kind) throw badRequest('unknown_provider_kind');
    const next = {
      kind,
      baseUrl: input.baseUrl === undefined ? row.baseUrl : input.baseUrl,
      model: input.model ?? row.model,
      apiKey: input.apiKey ?? row.apiKey,
    };
    return next.kind === row.kind &&
      next.baseUrl === row.baseUrl &&
      next.model === row.model &&
      next.apiKey === row.apiKey
      ? undefined
      : next;
  }

  private async requireSecret(reference: string): Promise<void> {
    const unknown = await this.vault.missing(
      secretNames({ apiKey: reference }),
    );
    if (unknown.length > 0)
      throw badRequest('unknown_secret', unknown.join(', '));
  }
}
