import { titleKey } from './release-title';
import { surpriseOf } from './reaction-math';
import type { ReleaseView } from './economy.types';

const NEAR_MS = 4 * 86_400_000;

export interface EventRow {
  id: string;
  sourceId: string;
  title: string;
  subject: string;
  importance: number;
  scheduledAt: Date;
  period: string | null;
  unit: string | null;
  actual: number | null;
  firstActual: number | null;
  forecast: number | null;
  consensus: number | null;
  previous: number | null;
}

export interface ReleaseGroup {
  lead: ReleaseView;
  others: ReleaseView[];
}

export const releaseView = (row: EventRow): ReleaseView => {
  const published = row.scheduledAt.getTime() <= Date.now();
  const actual = published ? (row.firstActual ?? row.actual) : null;
  const expected = row.consensus ?? row.forecast;
  return {
    id: row.id,
    title: row.title,
    subject: row.subject,
    importance: row.importance,
    scheduledAt: row.scheduledAt.toISOString(),
    period: row.period,
    unit: row.unit,
    actual,
    expected,
    previous: row.previous,
    surprise: surpriseOf(actual, expected),
  };
};

const slotOf = (row: EventRow): string =>
  `${row.subject}|${row.scheduledAt.getTime()}`;

const byWeight = (a: ReleaseView, b: ReleaseView): number =>
  b.importance - a.importance ||
  Number(b.expected !== null) - Number(a.expected !== null);

export const withoutDoubles = (
  rows: readonly EventRow[],
  sourceOrder: readonly string[],
): EventRow[] => {
  const rank = (row: EventRow): number => {
    const index = sourceOrder.indexOf(row.sourceId);
    return index === -1 ? sourceOrder.length : index;
  };
  const kept: EventRow[] = [];
  const slots = new Map<string, number>();
  const titles = new Map<string, { at: number; rank: number }[]>();
  for (const row of rows.toSorted((a, b) => rank(a) - rank(b))) {
    const slot = slotOf(row);
    const own = rank(row);
    const at = row.scheduledAt.getTime();
    const key = `${row.subject}|${titleKey(row.title)}`;
    const known = titles.get(key) ?? [];
    const double =
      (slots.get(slot) ?? own) < own ||
      known.some(
        (item) => item.rank < own && Math.abs(item.at - at) <= NEAR_MS,
      );
    if (double) continue;
    kept.push(row);
    if (!slots.has(slot)) slots.set(slot, own);
    titles.set(key, [...known, { at, rank: own }]);
  }
  return kept;
};

export const releaseGroups = (rows: readonly EventRow[]): ReleaseGroup[] => {
  const groups = new Map<string, ReleaseView[]>();
  for (const row of rows) {
    const slot = slotOf(row);
    groups.set(slot, [...(groups.get(slot) ?? []), releaseView(row)]);
  }
  return [...groups.values()]
    .flatMap((views) => {
      const [lead, ...others] = views.toSorted(byWeight);
      return lead ? [{ lead, others }] : [];
    })
    .toSorted(
      (a, b) =>
        a.lead.scheduledAt.localeCompare(b.lead.scheduledAt) ||
        b.lead.importance - a.lead.importance,
    );
};
