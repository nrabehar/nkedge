import { Worker } from 'node:worker_threads';

import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';

import type { IndicatorAnswer, IndicatorJob } from './indicator-job';

const MAX_MEMORY_MB = 128;
const IDLE_MS = 120_000;

export class IndicatorTooSlow extends Error {}

@Injectable()
export class IndicatorRunner implements OnModuleDestroy {
  private readonly logger = new Logger(IndicatorRunner.name);
  private thread?: Worker;
  private idle?: NodeJS.Timeout;
  private lastId = 0;

  async run(
    job: Omit<IndicatorJob, 'id'>,
    timeoutMs: number,
  ): Promise<IndicatorAnswer> {
    clearTimeout(this.idle);
    this.lastId += 1;
    const thread = this.open();
    try {
      return await this.ask(thread, { ...job, id: this.lastId }, timeoutMs);
    } catch (error) {
      await this.close();
      throw error;
    } finally {
      this.idle = setTimeout(() => void this.close(), IDLE_MS);
      this.idle.unref();
    }
  }

  async onModuleDestroy(): Promise<void> {
    clearTimeout(this.idle);
    await this.close();
  }

  private ask(
    thread: Worker,
    job: IndicatorJob,
    timeoutMs: number,
  ): Promise<IndicatorAnswer> {
    return new Promise((resolve, reject) => {
      const settle = (finish: () => void): void => {
        clearTimeout(timer);
        thread.off('message', onMessage);
        thread.off('error', onError);
        thread.off('exit', onExit);
        finish();
      };
      const onMessage = (answer: IndicatorAnswer): void => {
        if (answer.id === job.id) settle(() => resolve(answer));
      };
      const onError = (error: Error): void => settle(() => reject(error));
      const onExit = (): void =>
        settle(() => reject(new Error('the script thread stopped')));
      const timer = setTimeout(
        () => settle(() => reject(new IndicatorTooSlow())),
        timeoutMs,
      );
      thread.on('message', onMessage);
      thread.on('error', onError);
      thread.on('exit', onExit);
      thread.postMessage(job);
    });
  }

  private open(): Worker {
    if (this.thread) return this.thread;
    const thread = new Worker(
      new URL('./indicator-thread.js', import.meta.url),
      { resourceLimits: { maxOldGenerationSizeMb: MAX_MEMORY_MB } },
    );
    thread.on('error', (error: Error) => {
      this.logger.warn(`script thread failed: ${error.message}`);
      if (this.thread === thread) this.thread = undefined;
    });
    this.thread = thread;
    return thread;
  }

  private async close(): Promise<void> {
    const { thread } = this;
    this.thread = undefined;
    await thread?.terminate();
  }
}
