import { setImmediate as breathe } from 'node:timers/promises';

import { Injectable } from '@nestjs/common';

import { stepMs } from '#/market-data';
import type { ScannerSettings } from '../settings/scanner-settings';
import { DAY_MS } from '../snapshot/price-bar';
import { PriceReader } from '../snapshot/price-reader.service';
import type { PastRelease, StoredReactions } from './economy.types';
import { ReactionMeter } from './reaction-math';
import { ReleaseReader } from './release-reader.service';
import { releaseKey } from './release-title';

export const REACTION_RESOLUTION = 'M15';
const MEASURED_IMPORTANCE = 2;
const CHUNK = 40;

@Injectable()
export class ReactionBuilder {
  constructor(
    private readonly prices: PriceReader,
    private readonly releases: ReleaseReader,
  ) {}

  async build(
    instrumentId: string,
    subjects: readonly string[],
    settings: ScannerSettings,
    now: number,
  ): Promise<StoredReactions> {
    const from = new Date(now - settings.reactionDays * DAY_MS);
    const bars = await this.prices.since(
      instrumentId,
      REACTION_RESOLUTION,
      from,
    );
    const start = bars[0]?.time ?? now;
    const rows = await this.releases.between({
      from: new Date(start),
      to: new Date(now),
      subjects,
      minImportance: MEASURED_IMPORTANCE,
    });
    const groups = new Map<string, { title: string; list: PastRelease[] }>();
    for (const row of rows) {
      const key = releaseKey(row.subject, row.title);
      const group = groups.get(key) ?? { title: row.title, list: [] };
      group.title = row.title;
      group.list.push({
        at: row.scheduledAt.getTime(),
        actual: row.firstActual ?? row.actual,
        expected: row.consensus ?? row.forecast,
      });
      groups.set(key, group);
    }
    const meter = new ReactionMeter(
      bars,
      stepMs(REACTION_RESOLUTION),
      settings.reactionMinutes,
    );
    const measured: StoredReactions['releases'] = {};
    let done = 0;
    for (const [key, { title, list }] of groups) {
      const stats = meter.stats(list);
      if (stats) measured[key] = { ...stats, title };
      done += 1;
      if (done % CHUNK === 0) await breathe();
    }
    return {
      minutes: settings.reactionMinutes,
      from: start,
      releases: measured,
    };
  }
}
