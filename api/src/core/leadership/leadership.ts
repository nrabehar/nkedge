import type { Logger } from '@nestjs/common';

import type { LeaderLock } from './leader-lock';

export class Leadership {
  private current?: AbortController;
  private heartbeat?: NodeJS.Timeout;

  constructor(
    private readonly lock: LeaderLock,
    private readonly logger: Logger,
  ) {}

  async claim(): Promise<AbortSignal | undefined> {
    if (this.current) return this.current.signal;
    if (!(await this.lock.acquire())) return undefined;
    const leadership = new AbortController();
    this.current = leadership;
    this.logger.log('leadership acquired');
    this.heartbeat = setInterval(
      () => void this.renew(leadership),
      this.lock.ttlMs / 3,
    );
    return leadership.signal;
  }

  async release(): Promise<void> {
    this.stopHeartbeat();
    this.current = undefined;
    await this.lock.release().catch((error: unknown) => {
      this.logger.warn(`lock release failed: ${String(error)}`);
    });
  }

  private async renew(leadership: AbortController): Promise<void> {
    const held = await this.lock.renew().catch(() => false);
    if (held) return;
    this.logger.warn('leadership lost');
    leadership.abort();
    this.stopHeartbeat();
    if (this.current === leadership) this.current = undefined;
  }

  private stopHeartbeat(): void {
    clearInterval(this.heartbeat);
    this.heartbeat = undefined;
  }
}
