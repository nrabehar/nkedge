import { createHash } from 'node:crypto';

import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '@core/database';
import { VaultService } from '@core/vault';
import { callProvider } from './ai-adapters';
import {
  estimateTokens,
  limitReached,
  readAiLimits,
  type AccountUsage,
  strictestLimits,
  type AiLimits,
} from './ai-limits';
import {
  AI_KINDS,
  AiCallError,
  type AiFailure,
  type AiKind,
  type AiRequest,
} from './ai-types';
import { UsageMeter } from './usage-meter.service';

const COOLDOWN_MS: Record<AiFailure, number> = {
  rate_limited: 60_000,
  auth: 3_600_000,
  unavailable: 30_000,
  invalid: 0,
};

export interface AiCompletion {
  providerId: string;
  model: string;
  text: string;
  promptHash: string;
}

interface CallEntry {
  providerId: string;
  purpose: string;
  hash: string;
  started: number;
  status: string;
  inputTokens: number;
  outputTokens: number;
  error?: string;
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

const isKind = (value: string): value is AiKind =>
  (AI_KINDS as readonly string[]).includes(value);

const promptHash = (request: AiRequest): string =>
  createHash('sha256')
    .update(`${request.system}\n\n${request.prompt}`)
    .digest('hex');

export const isEligible = (
  cooldownUntil: Date | null,
  usage: AccountUsage,
  limits: AiLimits,
  plannedTokens: number,
  now: number,
): boolean =>
  !(cooldownUntil && cooldownUntil.getTime() > now) &&
  !limitReached(usage, limits, plannedTokens);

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

@Injectable()
export class AiPool {
  private readonly logger = new Logger(AiPool.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: VaultService,
    private readonly meter: UsageMeter,
  ) {}

  async ready(): Promise<boolean> {
    const count = await this.prisma.aiProvider.count({
      where: { enabled: true },
    });
    return count > 0;
  }

  async complete(purpose: string, request: AiRequest): Promise<AiCompletion> {
    const rows = await this.prisma.aiProvider.findMany({
      where: { enabled: true },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
    });
    const limits = accountLimits(rows);
    const hash = promptHash(request);
    const planned =
      estimateTokens(request.system + request.prompt) + request.maxTokens;
    for (const row of rows) {
      const now = Date.now();
      if (!isKind(row.kind)) continue;
      const usage = await this.meter.usage(row.account, now);
      const budget = limits.get(row.account) ?? {};
      if (!isEligible(row.cooldownUntil, usage, budget, planned, now)) continue;
      const completion = await this.attempt(
        row,
        row.kind,
        purpose,
        request,
        hash,
      );
      if (completion) return completion;
    }
    throw new AiCallError('unavailable', 'no AI provider is available');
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
    const completion = await this.attempt(
      row,
      row.kind,
      'test',
      request,
      promptHash(request),
    );
    if (!completion) {
      const fresh = await this.prisma.aiProvider.findUnique({ where: { id } });
      throw new AiCallError(
        'unavailable',
        fresh?.lastError ?? 'provider failed',
      );
    }
    return completion;
  }

  private async attempt(
    row: ProviderRow,
    kind: AiKind,
    purpose: string,
    request: AiRequest,
    hash: string,
  ): Promise<AiCompletion | undefined> {
    const started = Date.now();
    try {
      const apiKey = await this.vault.resolve(row.apiKey);
      if (typeof apiKey !== 'string')
        throw new AiCallError('auth', 'api key missing');
      const reply = await callProvider(
        { kind, baseUrl: row.baseUrl, model: row.model, apiKey },
        request,
      );
      const tokens = reply.inputTokens + reply.outputTokens;
      await this.meter.record(row.account, tokens);
      await this.log({
        providerId: row.id,
        purpose,
        hash,
        started,
        status: 'ok',
        inputTokens: reply.inputTokens,
        outputTokens: reply.outputTokens,
      });
      await this.prisma.aiProvider.update({
        where: { id: row.id },
        data: { lastError: null, cooldownUntil: null },
      });
      return {
        providerId: row.id,
        model: row.model,
        text: reply.text,
        promptHash: hash,
      };
    } catch (error) {
      const failure = error instanceof AiCallError ? error : undefined;
      const message = failure?.message ?? String(error);
      const pause = failure
        ? (failure.retryAfterMs ?? COOLDOWN_MS[failure.failure])
        : COOLDOWN_MS.unavailable;
      await this.meter.record(row.account, 0);
      await this.log({
        providerId: row.id,
        purpose,
        hash,
        started,
        status: failure?.failure ?? 'error',
        inputTokens: 0,
        outputTokens: 0,
        error: message,
      });
      await this.prisma.aiProvider.update({
        where: { id: row.id },
        data: {
          lastError: message.slice(0, 500),
          cooldownUntil: pause > 0 ? new Date(Date.now() + pause) : null,
        },
      });
      this.logger.warn(`${row.name}: ${message}`);
      return undefined;
    }
  }

  private async log(entry: CallEntry): Promise<void> {
    await this.prisma.aiCall.create({
      data: {
        providerId: entry.providerId,
        purpose: entry.purpose,
        promptHash: entry.hash,
        status: entry.status,
        inputTokens: entry.inputTokens,
        outputTokens: entry.outputTokens,
        latencyMs: Date.now() - entry.started,
        error: entry.error?.slice(0, 500) ?? null,
      },
    });
  }
}
