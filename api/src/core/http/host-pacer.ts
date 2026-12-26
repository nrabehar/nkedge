import { setTimeout as sleep } from 'node:timers/promises';

export class HostPacer {
  private readonly nextSlot = new Map<string, number>();
  private readonly blockedUntil = new Map<string, number>();

  async wait(url: string, intervalMs: number): Promise<void> {
    const host = new URL(url).host;
    const now = Date.now();
    const slot = Math.max(
      now,
      this.nextSlot.get(host) ?? 0,
      this.blockedUntil.get(host) ?? 0,
    );
    this.nextSlot.set(host, slot + intervalMs);
    if (slot > now) await sleep(slot - now);
  }

  block(url: string, durationMs: number): void {
    const host = new URL(url).host;
    const until = Date.now() + durationMs;
    this.blockedUntil.set(
      host,
      Math.max(until, this.blockedUntil.get(host) ?? 0),
    );
  }

  blockedFor(url: string): number {
    const until = this.blockedUntil.get(new URL(url).host) ?? 0;
    return Math.max(0, until - Date.now());
  }
}
