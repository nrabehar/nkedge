import { z } from 'zod';

import {
  conditionSchema,
  TRIGGERS,
  type AlertCondition,
  type AlertKind,
  type AlertTrigger,
  type ConditionOf,
} from '#/alerts';
import type { Alert } from '$prisma/client';

const sinceSchema = z.object({ since: z.number() });

export interface WatchedAlert {
  id: string;
  owner: string;
  name: string;
  instrumentId: string | null;
  symbol: string;
  resolution: string | null;
  condition: AlertCondition;
  trigger: AlertTrigger;
  message: string;
  urgent: boolean;
  cooldownMs: number;
  expiresAt: number | null;
  revision: number;
  since: number;
  state: unknown;
  lastFiredAt: number | null;
}

export type AlertFor<Kind extends AlertKind> = WatchedAlert & {
  condition: ConditionOf<Kind>;
};

export const isKind = <Kind extends AlertKind>(
  alert: WatchedAlert,
  kind: Kind,
): alert is AlertFor<Kind> => alert.condition.kind === kind;

export const toWatched = (
  row: Alert & { instrument: { symbol: string } | null },
): WatchedAlert | undefined => {
  const condition = conditionSchema.safeParse(row.condition);
  const trigger = z.enum(TRIGGERS).safeParse(row.trigger);
  if (!condition.success || !trigger.success) return undefined;
  const since = sinceSchema.safeParse(row.state);
  return {
    id: row.id,
    owner: row.owner,
    name: row.name,
    instrumentId: row.instrumentId,
    symbol: row.instrument?.symbol ?? '',
    resolution: row.resolution,
    condition: condition.data,
    trigger: trigger.data,
    message: row.message,
    urgent: row.urgent,
    cooldownMs: row.cooldownSeconds * 1000,
    expiresAt: row.expiresAt?.getTime() ?? null,
    revision: row.revision,
    since: since.success ? since.data.since : row.createdAt.getTime(),
    state: row.state,
    lastFiredAt: row.lastFiredAt?.getTime() ?? null,
  };
};
