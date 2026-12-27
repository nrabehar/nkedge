import { Injectable, Logger } from '@nestjs/common';

import {
  EventStore,
  SourceStateStore,
  type MacroSettings,
  type SourceState,
} from '#/macro-data';
import {
  ConnectorError,
  connectorDescriptor,
  type ConnectorDescriptor,
} from '#/macro-sources';
import { CalendarSync, type CalendarProgress } from './calendar-sync.service';
import { inBurst, retryDelayMs } from './collection-plan';
import { ConnectorPool, type SourceRecord } from './connector-pool.service';
import { DocumentsSync } from './documents-sync.service';
import { MacroPublisher } from './macro-publisher.service';
import { SeriesSync } from './series-sync.service';

const SECOND_MS = 1000;

export interface ScheduledSource extends SourceRecord {
  state: SourceState | null;
  pollSeconds: number | null;
}

@Injectable()
export class SourceRunner {
  private readonly logger = new Logger(SourceRunner.name);

  constructor(
    private readonly pool: ConnectorPool,
    private readonly events: EventStore,
    private readonly states: SourceStateStore,
    private readonly calendars: CalendarSync,
    private readonly series: SeriesSync,
    private readonly documents: DocumentsSync,
    private readonly publisher: MacroPublisher,
  ) {}

  async isDue(
    source: ScheduledSource,
    settings: MacroSettings,
    now: Date,
  ): Promise<{ due: boolean; burst: boolean }> {
    const state = source.state;
    const scheduled = !state?.nextRunAt || state.nextRunAt <= now;
    const descriptor = connectorDescriptor(source.connector);
    if (!descriptor?.liveActuals || (state?.failures ?? 0) > 0) {
      return { due: scheduled, burst: false };
    }
    const releases = await this.events.around(
      source.id,
      new Date(now.getTime() - settings.burstAfterSeconds * SECOND_MS),
      new Date(now.getTime() + settings.burstBeforeSeconds * SECOND_MS),
      settings.burstImportance,
    );
    const burst = inBurst(releases, now, settings);
    const rested =
      !state?.lastAttemptAt ||
      now.getTime() - state.lastAttemptAt.getTime() >=
        settings.burstEverySeconds * SECOND_MS;
    return { due: scheduled || (burst && rested), burst: burst && !scheduled };
  }

  async run(
    source: ScheduledSource,
    settings: MacroSettings,
    burst: boolean,
  ): Promise<void> {
    const now = new Date();
    const descriptor = connectorDescriptor(source.connector);
    await this.states.started(source.id, now);
    try {
      if (!descriptor) throw new Error(`unknown connector ${source.connector}`);
      const progress = await this.collect(
        source,
        descriptor,
        settings,
        burst,
        now,
      );
      await this.states.succeeded(
        source.id,
        now,
        new Date(
          now.getTime() +
            (progress.complete
              ? (source.pollSeconds ?? descriptor.pollSeconds)
              : settings.backfillPauseSeconds) *
              SECOND_MS,
        ),
        progress.reached,
      );
    } catch (error) {
      const failures = (source.state?.failures ?? 0) + 1;
      const retryAfter =
        error instanceof ConnectorError ? error.retryAfterMs : undefined;
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`${source.name}: ${message}`);
      await this.states.failed(
        source.id,
        now,
        message,
        new Date(
          now.getTime() +
            retryDelayMs(failures, settings.maxBackoffMinutes, retryAfter),
        ),
      );
    }
    await this.publisher.announce('source', [source.id]);
  }

  private async collect(
    source: ScheduledSource,
    descriptor: ConnectorDescriptor,
    settings: MacroSettings,
    burst: boolean,
    now: Date,
  ): Promise<CalendarProgress> {
    const connector = await this.pool.connectorOf(source);
    if (connector.kind === 'calendar') {
      return this.calendars.run(
        {
          sourceId: source.id,
          connector,
          descriptor,
          backfilledFrom: source.state?.backfilledFrom ?? null,
          burst,
        },
        settings,
        now,
      );
    }
    if (connector.kind === 'series') {
      await this.series.run(
        { sourceId: source.id, connector, descriptor },
        settings,
        now,
      );
      return { complete: true };
    }
    await this.documents.run({
      sourceId: source.id,
      connector,
      config: source.config,
    });
    return { complete: true };
  }
}
