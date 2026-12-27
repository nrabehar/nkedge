import { AiCallError } from './ai-types';

export type LaunchReason = 'first' | 'hedge' | 'retry';

export interface RaceOptions<Lane, Value> {
  next: () => Promise<Lane | undefined>;
  run: (
    lane: Lane,
    signal: AbortSignal,
    reason: LaunchReason,
  ) => Promise<Value>;
  hedgeMs: (lane: Lane) => number;
}

export interface RaceWin<Lane, Value> {
  lane: Lane;
  value: Value;
}

const noProvider = () =>
  new AiCallError('unavailable', 'no AI provider is available');

export const race = <Lane, Value>({
  next,
  run,
  hedgeMs,
}: RaceOptions<Lane, Value>): Promise<RaceWin<Lane, Value>> =>
  new Promise((resolve, reject) => {
    const controllers = new Set<AbortController>();
    let running = 0;
    let settled = false;
    let exhausted = false;
    let lastError: unknown = noProvider();
    let timer: NodeJS.Timeout | undefined;

    const fail = () => {
      if (settled || !exhausted || running > 0) return;
      settled = true;
      clearTimeout(timer);
      reject(lastError);
    };

    const launch = async (reason: LaunchReason): Promise<void> => {
      if (settled || exhausted) return;
      clearTimeout(timer);
      const lane = await next();
      if (lane === undefined) {
        exhausted = true;
        fail();
        return;
      }
      const controller = new AbortController();
      controllers.add(controller);
      running += 1;
      if (settled) controller.abort();
      else timer = setTimeout(() => void launch('hedge'), hedgeMs(lane));
      try {
        const value = await run(lane, controller.signal, reason);
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          for (const other of controllers)
            if (other !== controller) other.abort();
          resolve({ lane, value });
        }
      } catch (error) {
        if (!settled) {
          lastError = error;
          void launch('retry');
        }
      } finally {
        running -= 1;
        controllers.delete(controller);
        fail();
      }
    };

    void launch('first');
  });
