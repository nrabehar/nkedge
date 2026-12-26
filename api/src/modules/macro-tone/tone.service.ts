import { Injectable, Logger } from '@nestjs/common';

import { HostPacer, HttpUnreachable, sendHttp } from '@core/http';
import { PrismaService } from '@core/database';
import { AiCallError, AiPool } from '#/ai';
import { parseAiTone, toneRequest } from './ai-tone';
import { htmlToText } from './html-text';
import { lexiconTone } from './tone-lexicon';

const DAY_MS = 86_400_000;
const HOST_INTERVAL_MS = 2000;
const MAX_BODY = 20_000;
const LEXICON_BATCH = 200;
const TIMEOUT_MS = 30_000;
const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const LEXICON = 'lexicon';
const AI = 'ai';

export interface ToneRunSettings {
  lookbackDays: number;
  kindWeights: Record<string, number>;
  useAi: boolean;
  bodiesPerRun: number;
  aiPerRun: number;
}

export interface ToneRun {
  bodies: number;
  lexicon: number;
  ai: number;
}

const isText = (type: string | null): boolean =>
  type === null || type.includes('html') || type.includes('text/plain');

@Injectable()
export class ToneService {
  private readonly logger = new Logger(ToneService.name);
  private readonly pacer = new HostPacer();

  constructor(
    private readonly prisma: PrismaService,
    private readonly pool: AiPool,
  ) {}

  async run(settings: ToneRunSettings, now = new Date()): Promise<ToneRun> {
    const kinds = Object.entries(settings.kindWeights)
      .filter(([, weight]) => weight > 0)
      .toSorted((a, b) => b[1] - a[1])
      .map(([kind]) => kind);
    const since = new Date(now.getTime() - settings.lookbackDays * DAY_MS);
    const scope = { kind: { in: kinds }, publishedAt: { gte: since } };
    return {
      bodies: await this.fetchBodies(kinds, since, settings.bodiesPerRun),
      lexicon: await this.scoreLexicon(scope),
      ai: settings.useAi ? await this.scoreAi(scope, settings.aiPerRun) : 0,
    };
  }

  private async fetchBodies(
    kinds: readonly string[],
    since: Date,
    limit: number,
  ): Promise<number> {
    let fetched = 0;
    for (const kind of kinds) {
      if (fetched >= limit) break;
      const pending = await this.prisma.macroDocument.findMany({
        where: { kind, publishedAt: { gte: since }, bodyAt: null },
        orderBy: { publishedAt: 'desc' },
        take: limit - fetched,
        select: { id: true, url: true },
      });
      for (const document of pending) {
        const outcome = await this.fetchBody(document.url);
        await this.prisma.macroDocument.update({
          where: { id: document.id },
          data: { ...outcome, bodyAt: new Date() },
        });
      }
      fetched += pending.length;
    }
    return fetched;
  }

  private async fetchBody(
    url: string,
  ): Promise<{ body: string | null; bodyError: string | null }> {
    try {
      await this.pacer.wait(url, HOST_INTERVAL_MS);
      const reply = await sendHttp({
        url,
        headers: { 'user-agent': USER_AGENT, accept: 'text/html,*/*' },
        timeoutMs: TIMEOUT_MS,
        attempts: 2,
        retryRateLimited: false,
      });
      if (reply.status !== 200)
        return { body: null, bodyError: `HTTP ${reply.status}` };
      if (!isText(reply.headers.get('content-type'))) {
        return { body: null, bodyError: 'unsupported_content' };
      }
      const text = htmlToText(reply.text, MAX_BODY);
      return text.length > 0
        ? { body: text, bodyError: null }
        : { body: null, bodyError: 'empty_body' };
    } catch (error) {
      const reason =
        error instanceof HttpUnreachable ? error.message : String(error);
      return { body: null, bodyError: reason.slice(0, 300) };
    }
  }

  private async scoreLexicon(scope: {
    kind: { in: string[] };
    publishedAt: { gte: Date };
  }): Promise<number> {
    const pending = await this.prisma.macroDocument.findMany({
      where: {
        ...scope,
        bodyAt: { not: null },
        tones: { none: { method: LEXICON } },
      },
      take: LEXICON_BATCH,
      select: { id: true, title: true, summary: true, body: true },
    });
    if (pending.length === 0) return 0;
    const now = new Date();
    await this.prisma.documentTone.createMany({
      data: pending.map((document) => {
        const tone = lexiconTone(
          document.body ?? `${document.title}. ${document.summary ?? ''}`,
        );
        return {
          documentId: document.id,
          method: LEXICON,
          score: tone.score,
          confidence: tone.confidence,
          detail: { hawkish: tone.hawkish, dovish: tone.dovish },
          computedAt: now,
        };
      }),
      skipDuplicates: true,
    });
    return pending.length;
  }

  private async scoreAi(
    scope: { kind: { in: string[] }; publishedAt: { gte: Date } },
    limit: number,
  ): Promise<number> {
    if (limit === 0 || !(await this.pool.ready())) return 0;
    const pending = await this.prisma.macroDocument.findMany({
      where: { ...scope, body: { not: null }, tones: { none: { method: AI } } },
      orderBy: { publishedAt: 'desc' },
      take: limit,
      select: { id: true, subject: true, kind: true, title: true, body: true },
    });
    let scored = 0;
    for (const document of pending) {
      try {
        const completion = await this.pool.complete(
          'central_bank_tone',
          toneRequest({ ...document, text: document.body ?? '' }),
        );
        const tone = parseAiTone(completion.text);
        if (!tone) {
          this.logger.warn(`unreadable tone reply for document ${document.id}`);
          continue;
        }
        await this.prisma.documentTone.create({
          data: {
            documentId: document.id,
            method: AI,
            score: tone.score,
            confidence: tone.confidence,
            detail: { reason: tone.reason },
            providerId: completion.providerId,
            model: completion.model,
            promptHash: completion.promptHash,
            computedAt: new Date(),
          },
        });
        scored += 1;
      } catch (error) {
        if (error instanceof AiCallError) break;
        throw error;
      }
    }
    return scored;
  }
}
