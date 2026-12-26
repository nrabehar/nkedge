import { Injectable } from '@nestjs/common';

import { EventStore, type MacroSettings } from '#/macro-data';
import type { CalendarConnector, ConnectorDescriptor } from '#/macro-sources';
import {
  backfillPlan,
  burstWindow,
  chunkWindows,
  historyStart,
  liveWindow,
  type Window,
} from './collection-plan';
import { MacroPublisher } from './macro-publisher.service';

export interface CalendarProgress {
  reached?: Date;
  complete: boolean;
}

export interface CalendarRun {
  sourceId: string;
  connector: CalendarConnector;
  descriptor: ConnectorDescriptor;
  backfilledFrom: Date | null;
  burst: boolean;
}

@Injectable()
export class CalendarSync {
  constructor(
    private readonly events: EventStore,
    private readonly publisher: MacroPublisher,
  ) {}

  async run(
    run: CalendarRun,
    settings: MacroSettings,
    now: Date,
  ): Promise<CalendarProgress> {
    const maxDays = run.connector.maxWindowDays;
    if (run.burst) {
      const window = burstWindow(now, settings);
      await this.sync(run, chunkWindows(window.from, window.to, maxDays), now);
      return { complete: true };
    }
    const live = liveWindow(now, settings);
    await this.sync(run, chunkWindows(live.from, live.to, maxDays), now);
    if (!run.descriptor.historyFrom) return { complete: true };
    const start = historyStart(run.descriptor.historyFrom);
    const backfill = backfillPlan(
      run.backfilledFrom,
      start,
      now,
      maxDays,
      settings,
    );
    await this.sync(run, backfill.windows, now);
    return { reached: backfill.reached, complete: backfill.complete };
  }

  private async sync(
    run: CalendarRun,
    windows: readonly Window[],
    now: Date,
  ): Promise<void> {
    for (const window of windows) {
      const events = await run.connector.events(window.from, window.to);
      const changed = await this.events.save(run.sourceId, events, now);
      await this.publisher.announce('event', changed);
    }
  }
}
