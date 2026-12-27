import { createHash } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '@core/database';
import { VaultService } from '@core/vault';
import { callProvider } from './ai-adapters';
import { agreementOf, type ConsensusRule } from './ai-combine';
import {
  estimateTokens,
  readAiLimits,
  strictestLimits,
  type AiLimits,
} from './ai-limits';
import { race, type LaunchReason } from './ai-race';
import {
  diverseOrder,
  headroom,
  hedgeDelayMs,
  rankCandidates,
  slotsFor,
  type Candidate,
} from './ai-ranking';
import { purposeSettings, type AiSettings } from './ai-settings';
import { AiSettingsService } from './ai-settings.service';
import { voterCount } from './ai-strategy';
import {
  AI_KINDS,
  AiCallError,
  type AiFailure,
  type AiKind,
  type AiRequest,
} from './ai-types';
import { ProviderStatsService } from './provider-stats.service';
import { UsageMeter } from './usage-meter.service';

const pauseMs = (failure: AiFailure, settings: AiSettings): number => {
  if (failure === 'rate_limited') return settings.rateLimitPauseSeconds * 1000;
  if (failure === 'auth') return settings.refusedKeyPauseMinutes * 60_000;
  if (failure === 'unavailable') return settings.outagePauseSeconds * 1000;
  return 0;
};

const CLAIM_ATTEMPTS = 40;
const CLAIM_WAIT_MS = 250;

export interface AiCompletion {
  providerId: string;
  model: string;
  text: string;
  promptHash: string;
}

interface AiAnswer<T> {
  providerId: string;
  model: string;
  value: T;
}

export interface AiConsensus<T> {
  value: T;
  agreement: number;
  answers: AiAnswer<T>[];
  promptHash: string;
}

interface ProviderRow {
  id: string;
  name: string;
  kind: string;
  baseUrl: string | null;
  model: string;
  apiKey: string;
  account: string;
  limits: unknown;
  cooldownUntil: Date | null;
}

interface Lane extends Candidate {
  row: ProviderRow;
  kind: AiKind;
}

interface Call {
  purpose: string;
  request: AiRequest;
  hash: string;
  role: string;
  settings: AiSettings;
}

const isKind = (value: string): value is AiKind =>
  (AI_KINDS as readonly string[]).includes(value);

const promptHash = (request: AiRequest): string =>
  createHash('sha256')
    .update(`${request.system}\n\n${request.prompt}`)
    .digest('hex');

const plannedTokens = (request: AiRequest): number =>
  estimateTokens(request.system + request.prompt) + request.maxTokens;

const accountLimits = (rows: readonly ProviderRow[]): Map<string, AiLimits> => {
  const grouped = new Map<string, AiLimits[]>();
  for (const row of rows) {
    grouped.set(row.account, [
      ...(grouped.get(row.account) ?? []),
      readAiLimits(row.limits),
    ]);
  }
  return new Map(
    [...grouped].map(([account, limits]) => [account, strictestLimits(limits)]),
  );
};

const roleOf = (reason: LaunchReason, voting: boolean): string =>
  reason === 'first' ? (voting ? 'voter' : 'first') : reason;

const asText: ConsensusRule<string> = {
  parse: (text) => text,
  combine: (answers) => answers[0] ?? '',
  distance: () => 0,
};

@Injectable()
export class AiPool {
  private readonly logger = new Logger(AiPool.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: VaultService,
    private readonly meter: UsageMeter,
    private readonly stats: ProviderStatsService,
    private readonly settings: AiSettingsService,
  ) {}

  async ready(): Promise<boolean> {
    const count = await this.prisma.aiProvider.count({
      where: { enabled: true },
    });
    return count > 0;
  }

  async capacity(): Promise<number> {
    const [settings, rows] = await Promise.all([
      this.settings.current(),
      this.prisma.aiProvider.findMany({
        where: { enabled: true },
        select: { limits: true },
      }),
    ]);
    return rows.reduce(
      (sum, row) => sum + slotsFor(readAiLimits(row.limits), settings),
      0,
    );
  }

  async complete(purpose: string, request: AiRequest): Promise<AiCompletion> {
    const result = await this.ask(purpose, request, asText, 1);
    const [answer] = result.answers;
    if (!answer)
      throw new AiCallError('unavailable', 'no AI provider answered');
    return {
      providerId: answer.providerId,
      model: answer.model,
      text: answer.value,
      promptHash: result.promptHash,
    };
  }

  async ask<T>(
    purpose: string,
    request: AiRequest,
    rule: ConsensusRule<T>,
    maxVoters?: number,
  ): Promise<AiConsensus<T>> {
    const hash = promptHash(request);
    const planned = plannedTokens(request);
    const settings = await this.settings.current();
    const { voters: desired, providerIds } = purposeSettings(settings, purpose);
    const lanes = await this.lanes(planned, settings, providerIds);
    const voters = voterCount(
      Math.min(desired, maxVoters ?? desired),
      lanes.map((lane) => headroom(lane.usage, lane.limits)),
      settings.spareQuotaPercent,
    );
    const used = new Set<string>();
    const voting = voters > 1;
    const results = await Promise.allSettled(
      Array.from({ length: voters }, () =>
        race<Lane, T>({
          next: () => this.claim(planned, used, settings, providerIds),
          hedgeMs: (lane) => hedgeDelayMs(lane.stats, settings),
          run: async (lane, signal, reason) => {
            const completion = await this.attempt(
              lane,
              {
                purpose,
                request,
                hash,
                role: roleOf(reason, voting),
                settings,
              },
              signal,
            );
            const value = rule.parse(completion.text);
            if (value === undefined) {
              await this.stats.failed(lane.id);
              throw new AiCallError('invalid', 'unreadable answer');
            }
            return value;
          },
        }),
      ),
    );
    const answers = results.flatMap((result) =>
      result.status === 'fulfilled'
        ? [
            {
              providerId: result.value.lane.id,
              model: result.value.lane.row.model,
              value: result.value.value,
            },
          ]
        : [],
    );
    if (answers.length === 0) {
      const failure = results.find((result) => result.status === 'rejected');
      throw failure?.reason instanceof AiCallError
        ? failure.reason
        : new AiCallError('unavailable', 'no AI provider answered');
    }
    const value = rule.combine(answers.map((answer) => answer.value));
    const distances = answers.map((answer) =>
      rule.distance(answer.value, value),
    );
    if (answers.length > 1)
      await Promise.all(
        answers.map((answer, index) =>
          this.stats.agreed(answer.providerId, 1 - (distances[index] ?? 0)),
        ),
      );
    return {
      value,
      agreement: agreementOf(distances),
      answers,
      promptHash: hash,
    };
  }

  async test(id: string): Promise<AiCompletion> {
    const row = await this.prisma.aiProvider.findUnique({ where: { id } });
    if (!row) throw new AiCallError('invalid', 'AI provider not found');
    if (!isKind(row.kind))
      throw new AiCallError('invalid', 'unknown provider kind');
    const request: AiRequest = {
      system: 'Reply with the JSON object {"ok": true}.',
      prompt: 'ping',
      maxTokens: 512,
      json: true,
    };
    const settings = await this.settings.current();
    const limits = readAiLimits(row.limits);
    const usage = await this.meter.usage(row.account);
    const stats = (await this.stats.read([row.id])).get(row.id);
    if (!stats) throw new AiCallError('invalid', 'AI provider not found');
    await this.stats.acquire(row.id, Number.MAX_SAFE_INTEGER);
    await this.meter.reserve(row.account);
    return this.attempt(
      { ...row, kind: row.kind, row, limits, usage, stats },
      {
        purpose: 'test',
        request,
        hash: promptHash(request),
        role: 'first',
        settings,
      },
    );
  }

  private async lanes(
    planned: number,
    settings: AiSettings,
    providerIds: readonly string[],
  ): Promise<Lane[]> {
    const rows = await this.prisma.aiProvider.findMany({
      where: { enabled: true },
      orderBy: { createdAt: 'asc' },
    });
    const limits = accountLimits(rows);
    const stats = await this.stats.read(rows.map((row) => row.id));
    const usage = new Map(
      await Promise.all(
        [...new Set(rows.map((row) => row.account))].map(
          async (account) =>
            [account, await this.meter.usage(account)] as const,
        ),
      ),
    );
    const lanes = rows.flatMap((row): Lane[] => {
      const accountUsage = usage.get(row.account);
      const rowStats = stats.get(row.id);
      if (!isKind(row.kind) || !accountUsage || !rowStats) return [];
      return [
        {
          id: row.id,
          account: row.account,
          cooldownUntil: row.cooldownUntil,
          limits: limits.get(row.account) ?? {},
          usage: accountUsage,
          stats: rowStats,
          row,
          kind: row.kind,
        },
      ];
    });
    const chosen = lanes.filter(
      (lane) => providerIds.length === 0 || providerIds.includes(lane.id),
    );
    return diverseOrder(rankCandidates(chosen, planned, Date.now(), settings));
  }

  private async claim(
    planned: number,
    used: Set<string>,
    settings: AiSettings,
    providerIds: readonly string[],
  ): Promise<Lane | undefined> {
    for (let attempt = 0; attempt < CLAIM_ATTEMPTS; attempt++) {
      const open = (await this.lanes(planned, settings, providerIds)).filter(
        (lane) => !used.has(lane.id),
      );
      if (open.length === 0) return undefined;
      for (const lane of open) {
        if (used.has(lane.id)) continue;
        used.add(lane.id);
        if (
          await this.stats.acquire(lane.id, slotsFor(lane.limits, settings))
        ) {
          await this.meter.reserve(lane.account);
          return lane;
        }
        used.delete(lane.id);
      }
      await sleep(CLAIM_WAIT_MS);
    }
    return undefined;
  }

  private async attempt(
    lane: Lane,
    call: Call,
    signal?: AbortSignal,
  ): Promise<AiCompletion> {
    const { row } = lane;
    const started = Date.now();
    try {
      const apiKey = await this.vault.resolve(row.apiKey);
      if (typeof apiKey !== 'string')
        throw new AiCallError('auth', 'api key missing');
      const reply = await callProvider(
        {
          kind: lane.kind,
          baseUrl: row.baseUrl,
          model: row.model,
          apiKey,
          timeoutMs: call.settings.requestTimeoutSeconds * 1000,
        },
        call.request,
        signal,
      );
      await this.meter.addTokens(
        row.account,
        reply.inputTokens + reply.outputTokens,
      );
      await this.stats.succeeded(row.id, Date.now() - started);
      await this.log(row.id, call, started, {
        status: 'ok',
        inputTokens: reply.inputTokens,
        outputTokens: reply.outputTokens,
      });
      if (row.cooldownUntil || lane.row.cooldownUntil)
        await this.prisma.aiProvider.update({
          where: { id: row.id },
          data: { lastError: null, cooldownUntil: null },
        });
      return {
        providerId: row.id,
        model: row.model,
        text: reply.text,
        promptHash: call.hash,
      };
    } catch (error) {
      const failure =
        error instanceof AiCallError
          ? error
          : new AiCallError('unavailable', String(error));
      await this.log(row.id, call, started, {
        status: failure.failure,
        error: failure.message,
      });
      if (failure.failure !== 'cancelled')
        await this.penalize(row, failure, call.settings);
      throw failure;
    } finally {
      await this.stats.release(row.id);
    }
  }

  private async penalize(
    row: ProviderRow,
    failure: AiCallError,
    settings: AiSettings,
  ): Promise<void> {
    await this.stats.failed(row.id);
    const pause = failure.retryAfterMs ?? pauseMs(failure.failure, settings);
    await this.prisma.aiProvider.update({
      where: { id: row.id },
      data: {
        lastError: failure.message.slice(0, 500),
        cooldownUntil: pause > 0 ? new Date(Date.now() + pause) : null,
      },
    });
    this.logger.warn(`${row.name}: ${failure.message}`);
  }

  private async log(
    providerId: string,
    call: Call,
    started: number,
    outcome: {
      status: string;
      inputTokens?: number;
      outputTokens?: number;
      error?: string;
    },
  ): Promise<void> {
    await this.prisma.aiCall.create({
      data: {
        providerId,
        purpose: call.purpose,
        promptHash: call.hash,
        role: call.role,
        status: outcome.status,
        inputTokens: outcome.inputTokens ?? 0,
        outputTokens: outcome.outputTokens ?? 0,
        latencyMs: Date.now() - started,
        error: outcome.error?.slice(0, 500) ?? null,
      },
    });
  }
}
