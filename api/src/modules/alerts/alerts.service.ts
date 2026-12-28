import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import {
  ApiError,
  badRequest,
  conflict,
  forbidden,
  notFound,
} from '@common/errors/api.errors';
import { LIVE_RESOLUTIONS, resolutionSeconds } from '#/market-data';
import { MarketBoardService } from '#/market-scanner';
import { PrismaService } from '@core/database';
import type { Principal } from '@core/principal';
import type { Prisma } from '$prisma/client';
import {
  NotificationSettingsService,
  Notifier,
  ownerOf,
  PreferencesService,
} from '#/notifications';
import { AlertAccess } from './alert-access.service';
import {
  conditionSchema,
  shapeProblem,
  TRIGGERS,
  type CreateAlert,
  type UpdateAlert,
} from './alert-conditions';
import {
  STOP_REASONS,
  type AlertOptions,
  type AlertView,
  type ImportResult,
} from './alert.types';
import { scriptProblem } from './script-check';
import { STARTER_ALERTS } from './starter-alerts';

const SUBJECT_WINDOW_MS = 90 * 86_400_000;
const INCLUDE = { instrument: { select: { symbol: true } } } as const;

type AlertRow = Prisma.AlertGetPayload<{ include: typeof INCLUDE }>;

const viewOf = (row: AlertRow): AlertView => ({
  id: row.id,
  name: row.name,
  instrumentId: row.instrumentId,
  symbol: row.instrument?.symbol ?? null,
  resolution: row.resolution,
  condition: conditionSchema.parse(row.condition),
  trigger: z.enum(TRIGGERS).parse(row.trigger),
  message: row.message,
  urgent: row.urgent,
  cooldownSeconds: row.cooldownSeconds,
  expiresAt: row.expiresAt?.toISOString() ?? null,
  enabled: row.enabled,
  stopReason: z.enum(STOP_REASONS).nullable().catch(null).parse(row.stopReason),
  firedCount: row.firedCount,
  lastFiredAt: row.lastFiredAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const RESTARTS: readonly (keyof UpdateAlert)[] = [
  'condition',
  'instrumentId',
  'resolution',
  'trigger',
];

@Injectable()
export class AlertsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AlertAccess,
    private readonly settings: NotificationSettingsService,
    private readonly preferences: PreferencesService,
    private readonly notifier: Notifier,
    private readonly boards: MarketBoardService,
  ) {}

  async list(
    principal: Principal,
    instrumentId?: string,
  ): Promise<AlertView[]> {
    const owner = ownerOf(principal);
    if (await this.preferences.claimSeed(owner)) await this.seed(principal);
    const rows = await this.prisma.alert.findMany({
      where: { owner, instrumentId },
      include: INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(viewOf);
  }

  async options(principal: Principal): Promise<AlertOptions> {
    const [settings, active, subjects] = await Promise.all([
      this.settings.current(),
      this.prisma.alert.count({ where: { owner: ownerOf(principal) } }),
      this.prisma.macroEvent.findMany({
        where: {
          scheduledAt: { gte: new Date(Date.now() - SUBJECT_WINDOW_MS) },
        },
        distinct: ['subject'],
        select: { subject: true },
        orderBy: { subject: 'asc' },
      }),
    ]);
    return {
      max: settings.maxAlertsPerPerson,
      active,
      subjects: subjects.map((row) => row.subject),
    };
  }

  async create(principal: Principal, input: CreateAlert): Promise<AlertView> {
    const owner = ownerOf(principal);
    await this.room(owner);
    const view = await this.insert(principal, input);
    await this.notifier.changed(owner);
    return view;
  }

  async importMany(
    principal: Principal,
    inputs: readonly CreateAlert[],
  ): Promise<ImportResult> {
    const owner = ownerOf(principal);
    const result: ImportResult = { created: [], skipped: [] };
    for (const input of inputs) {
      try {
        await this.room(owner);
        result.created.push(await this.insert(principal, input));
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        result.skipped.push({ name: input.name, reason: error.code });
      }
    }
    await this.notifier.changed(owner);
    return result;
  }

  async update(
    principal: Principal,
    id: string,
    patch: UpdateAlert,
  ): Promise<AlertView> {
    const owner = ownerOf(principal);
    const current = viewOf(await this.owned(owner, id));
    const expiresAt =
      patch.expiresAt === undefined
        ? current.expiresAt === null
          ? null
          : new Date(current.expiresAt)
        : patch.expiresAt;
    const next = { ...current, ...patch, expiresAt };
    const restarts =
      RESTARTS.some((key) => patch[key] !== undefined) ||
      (next.enabled && !current.enabled);
    if (restarts) await this.validate(principal, next);
    const row = await this.prisma.alert.update({
      where: { id },
      data: {
        ...patch,
        kind: next.condition.kind,
        revision: { increment: 1 },
        stopReason: next.enabled ? null : (current.stopReason ?? 'paused'),
        ...(restarts ? { state: { since: Date.now() } } : {}),
      },
      include: INCLUDE,
    });
    await this.notifier.changed(owner);
    return viewOf(row);
  }

  async remove(principal: Principal, ids: readonly string[]): Promise<void> {
    const owner = ownerOf(principal);
    const { count } = await this.prisma.alert.deleteMany({
      where: { id: { in: [...ids] }, owner },
    });
    if (count === 0) throw notFound('alert_not_found');
    await this.notifier.changed(owner);
  }

  private async seed(principal: Principal): Promise<void> {
    for (const starter of STARTER_ALERTS) {
      const { condition, instrumentId } = starter;
      if (await this.access.allows(principal, condition.kind, instrumentId)) {
        await this.insert(principal, starter);
      }
    }
  }

  private async insert(
    principal: Principal,
    input: CreateAlert,
  ): Promise<AlertView> {
    await this.validate(principal, input);
    const row = await this.prisma.alert.create({
      data: {
        ...input,
        owner: ownerOf(principal),
        kind: input.condition.kind,
        stopReason: input.enabled ? null : 'paused',
        state: { since: Date.now() },
      },
      include: INCLUDE,
    });
    return viewOf(row);
  }

  private async validate(
    principal: Principal,
    input: Pick<
      CreateAlert,
      'condition' | 'instrumentId' | 'resolution' | 'trigger' | 'expiresAt'
    >,
  ): Promise<void> {
    const problem = shapeProblem(input) ?? scriptProblem(input.condition);
    if (problem) throw badRequest(problem);
    if (input.expiresAt && input.expiresAt.getTime() <= Date.now()) {
      throw badRequest('expiry_in_past');
    }
    const { condition, instrumentId } = input;
    if (instrumentId) {
      const known = await this.prisma.instrument.count({
        where: { id: instrumentId },
      });
      if (known === 0) throw notFound('instrument_not_found');
      if (condition.kind === 'indicator') {
        await this.requireHistory(instrumentId, input.resolution ?? '');
      }
    }
    if (
      condition.kind === 'scan' &&
      !(await this.boards.hasView(principal, condition.viewId))
    ) {
      throw notFound('view_not_found');
    }
    if (!(await this.access.allows(principal, condition.kind, instrumentId))) {
      throw forbidden('alert_not_allowed');
    }
  }

  private async requireHistory(
    instrumentId: string,
    resolution: string,
  ): Promise<void> {
    const targets = await this.prisma.collectionTarget.findMany({
      where: {
        instrumentId,
        enabled: true,
        resolution: { notIn: [...LIVE_RESOLUTIONS] },
      },
      select: { resolution: true },
    });
    const step = resolutionSeconds(resolution) ?? 0;
    const stored = targets.some(
      (target) =>
        step % (resolutionSeconds(target.resolution) ?? Infinity) === 0,
    );
    if (!stored) throw badRequest('interval_not_collected');
  }

  private async room(owner: string): Promise<void> {
    const { maxAlertsPerPerson } = await this.settings.current();
    const count = await this.prisma.alert.count({ where: { owner } });
    if (count >= maxAlertsPerPerson) throw conflict('too_many_alerts');
  }

  private async owned(owner: string, id: string): Promise<AlertRow> {
    const row = await this.prisma.alert.findFirst({
      where: { id, owner },
      include: INCLUDE,
    });
    if (!row) throw notFound('alert_not_found');
    return row;
  }
}
