import { Injectable, Logger } from '@nestjs/common';

import { HostPacer, HttpUnreachable, sendHttp } from '@core/http';
import { PrismaService } from '@core/database';
import { AiCallError, AiPool, mapLimit } from '#/ai';
import { toneRequest, toneRule } from './ai-tone';
import { htmlToText } from './html-text';
import { lexiconReader, type ToneWords } from './tone-lexicon';

const DAY_MS = 86_400_000;
const HOST_INTERVAL_MS = 2000;
const MAX_BODY = 20_000;
const LEXICON_BATCH = 200;
const TIMEOUT_MS = 30_000;
const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const LEXICON = 'lexicon';
const AI = 'ai';

export interface ToneRunSettings extends ToneWords {
  instructions: string;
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
      lexicon: await this.scoreLexicon(scope, settings),
      ai: settings.useAi ? await this.scoreAi(scope, settings) : 0,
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

  async forgetLexicon(): Promise<void> {
    await this.prisma.documentTone.deleteMany({
      where: { method: LEXICON, document: { body: { not: null } } },
    });
  }

  private async scoreLexicon(
    scope: { kind: { in: string[] }; publishedAt: { gte: Date } },
    words: ToneWords,
  ): Promise<number> {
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
    const read = lexiconReader(words);
    await this.prisma.documentTone.createMany({
      data: pending.map((document) => {
        const tone = read(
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
    { aiPerRun: limit, instructions }: ToneRunSettings,
  ): Promise<number> {
    if (limit === 0 || !(await this.pool.ready())) return 0;
    const pending = await this.prisma.macroDocument.findMany({
      where: { ...scope, body: { not: null }, tones: { none: { method: AI } } },
      orderBy: { publishedAt: 'desc' },
      take: limit,
      select: { id: true, subject: true, kind: true, title: true, body: true },
    });
    const capacity = await this.pool.capacity();
    const results = await mapLimit(pending, capacity, (document) =>
      this.scoreOne(document, instructions),
    );
    const scored = results.filter(
      (result) => result.status === 'fulfilled' && result.value,
    ).length;
    for (const result of results)
      if (
        result.status === 'rejected' &&
        !(result.reason instanceof AiCallError)
      )
        throw result.reason;
    return scored;
  }

  private async scoreOne(
    document: {
      id: string;
      subject: string;
      kind: string;
      title: string;
      body: string | null;
    },
    instructions: string,
  ): Promise<boolean> {
    const result = await this.pool.ask(
      'central_bank_tone',
      toneRequest({ ...document, text: document.body ?? '' }, instructions),
      toneRule,
    );
    const lead = result.answers[0];
    await this.prisma.documentTone.create({
      data: {
        documentId: document.id,
        method: AI,
        score: result.value.score,
        confidence: result.value.confidence,
        detail: {
          reason: result.value.reason,
          agreement: result.agreement,
          answers: result.answers.map((answer) => ({
            providerId: answer.providerId,
            model: answer.model,
            score: answer.value.score,
            confidence: answer.value.confidence,
          })),
        },
        providerId: lead?.providerId ?? null,
        model: result.answers.map((answer) => answer.model).join(' + '),
        promptHash: result.promptHash,
        computedAt: new Date(),
      },
    });
    return true;
  }
}
