import { Injectable } from '@nestjs/common';

import { groupBy } from '@common/collections/group-by';
import { AlertAccess } from '#/alerts';
import { MarketBoardService, type ScannedLists } from '#/market-scanner';
import { AlertBook } from './alert-book.service';
import { AlertFirer } from './alert-firer.service';
import { followList, readMembers } from './list-members';
import type { AlertFor } from './watched-alert';
import { fillMessage, joined as listed, timeText } from './wording';

const EVERY_MS = 60_000;
const NAMES_SHOWN = 8;

const headline = (
  list: string,
  joined: readonly string[],
  left: readonly string[],
): string => {
  if (joined.length > 0 && left.length > 0) {
    return `“${list}”: ${joined.length.toString()} in, ${left.length.toString()} out`;
  }
  const moved = joined.length > 0 ? joined : left;
  const who =
    moved.length === 1 ? moved[0] : `${moved.length.toString()} markets`;
  return `${who} ${joined.length > 0 ? 'joined' : 'left'} “${list}”`;
};

const details = (joined: readonly string[], left: readonly string[]): string =>
  [
    joined.length > 0 ? `In: ${listed(joined, NAMES_SHOWN)}.` : '',
    left.length > 0 ? `Out: ${listed(left, NAMES_SHOWN)}.` : '',
    'This is not advice to buy or sell.',
  ]
    .filter(Boolean)
    .join(' ');

@Injectable()
export class ScanWatch {
  private ranAt = 0;

  constructor(
    private readonly alerts: AlertBook,
    private readonly firer: AlertFirer,
    private readonly rights: AlertAccess,
    private readonly boards: MarketBoardService,
  ) {}

  async run(now: number): Promise<void> {
    if (now - this.ranAt < EVERY_MS) return;
    this.ranAt = now;
    const owners = groupBy(this.alerts.of('scan'), (alert) => alert.owner);
    for (const [owner, alerts] of owners) {
      const principal = await this.rights.activePrincipal(owner);
      if (!principal) continue;
      const scanned = await this.boards.scanLists(principal);
      for (const alert of alerts) await this.check(alert, scanned, now);
    }
  }

  private async check(
    alert: AlertFor<'scan'>,
    { computedAt, markets, lists }: ScannedLists,
    now: number,
  ): Promise<void> {
    const { viewId, viewName, change } = alert.condition;
    const list = lists.get(viewId);
    if (!list) {
      await this.alerts.stop(alert, 'list_removed');
      return;
    }
    if (computedAt === null) return;
    const before = readMembers(alert.state);
    const { members, ...moves } = followList(before, list, markets, now);
    const namesOf = (ids: readonly string[]): string[] =>
      ids.map((id) => markets.get(id) ?? id);
    const joined = change === 'leaves' ? [] : namesOf(moves.joined);
    const left = change === 'joins' ? [] : namesOf(moves.left);
    if (joined.length + left.length === 0) {
      if (JSON.stringify(before) !== JSON.stringify(members)) {
        this.alerts.keep(alert, members);
      }
      return;
    }
    const text = details(joined, left);
    await this.firer.fire(alert, {
      type: 'scan',
      title: headline(list.name ?? viewName, joined, left),
      body:
        fillMessage(alert.message, {
          name: alert.name,
          symbol: listed([...joined, ...left], NAMES_SHOWN),
          time: timeText(now),
          text,
        }) || text,
      link: `/markets?${new URLSearchParams({ view: viewId }).toString()}`,
      key: `scan:${alert.id}:${alert.revision.toString()}:${now.toString()}`,
      state: members,
    });
  }
}
