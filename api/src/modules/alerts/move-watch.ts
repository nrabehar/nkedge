import { z } from 'zod';

import type { ConditionOf } from './alert-conditions';

const REARM_SHARE = 0.8;

const stateSchema = z.object({
  inside: z.boolean(),
  quietUntil: z.number(),
});
export type MoveState = z.infer<typeof stateSchema>;

export const readMoveState = (stored: unknown): MoveState => {
  const parsed = stateSchema.safeParse(stored);
  return parsed.success ? parsed.data : { inside: false, quietUntil: 0 };
};

export interface MoveWindow {
  high: number;
  low: number;
  last: number;
  at: number;
}

export interface MoveFire {
  percent: number;
  direction: 'up' | 'down';
}

type Watched = Pick<ConditionOf<'move'>, 'percent' | 'minutes' | 'direction'>;

export const watchMove = (
  condition: Watched,
  window: MoveWindow,
  state: MoveState,
): { fire?: MoveFire; state: MoveState } => {
  const rise =
    condition.direction === 'down' ? 0 : (window.last / window.low - 1) * 100;
  const fall =
    condition.direction === 'up' ? 0 : (1 - window.last / window.high) * 100;
  const percent = Math.max(rise, fall);
  const reached = percent >= condition.percent;
  if (reached && !state.inside && window.at >= state.quietUntil) {
    return {
      fire: { percent, direction: rise >= fall ? 'up' : 'down' },
      state: {
        inside: true,
        quietUntil: window.at + condition.minutes * 60_000,
      },
    };
  }
  const inside =
    state.inside &&
    percent >= condition.percent * REARM_SHARE &&
    window.at < state.quietUntil;
  return { state: { ...state, inside } };
};
