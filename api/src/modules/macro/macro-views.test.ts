import { describe, expect, it } from 'vitest';

import {
  connectorView,
  seriesView,
  sourceStatus,
  sourceView,
} from './macro-views';

const at = new Date('2026-12-20T10:00:00Z');

describe('sourceView', () => {
  it('keeps only text config values and resolves the connector kind', () => {
    const view = sourceView({
      id: 'a',
      name: 'Cboe',
      connector: 'cboe',
      config: { url: 'x', bad: 3 },
      enabled: true,
      pollSeconds: null,
      createdAt: at,
      updatedAt: at,
      state: null,
      _count: { series: 2 },
    });
    expect(view.config).toEqual({ url: 'x' });
    expect(view.kind).toBe('series');
    expect(view.health).toBeNull();
    expect(view.seriesCount).toBe(2);
  });

  it('reports no kind for an unknown connector', () => {
    const view = sourceView({
      id: 'a',
      name: 'Gone',
      connector: 'removed-connector',
      config: null,
      enabled: false,
      pollSeconds: null,
      createdAt: at,
      updatedAt: at,
      state: null,
      _count: { series: 0 },
    });
    expect(view.kind).toBeNull();
    expect(view.config).toEqual({});
  });
});

describe('seriesView', () => {
  it('exposes the newest observation when there is one', () => {
    const view = seriesView({
      id: 's',
      sourceId: 'a',
      ref: 'VIX',
      name: 'VIX',
      subject: 'USD',
      kind: 'volatility',
      unit: 'index',
      enabled: true,
      observations: [
        {
          period: at,
          value: 15,
          firstValue: 14,
          availableAt: at,
          revisedAt: null,
        },
      ],
    });
    expect(view.latest).toEqual({
      period: at.toISOString(),
      value: 15,
      firstValue: 14,
      availableAt: at.toISOString(),
      revisedAt: null,
    });
  });
});

describe('connectorView', () => {
  it('replaces presets with their count', () => {
    const view = connectorView({
      type: 't',
      label: 'T',
      kind: 'series',
      site: 'https://x',
      fields: [],
      pollSeconds: 60,
      minIntervalMs: 0,
      publicationLagHours: 0,
      presets: [
        { ref: 'a', name: 'A', subject: 'USD', kind: 'other', unit: 'u' },
      ],
    });
    expect(view.presetCount).toBe(1);
    expect('presets' in view).toBe(false);
  });
});

const stateAt = (patch: {
  startedAt?: Date | null;
  nextRunAt?: Date | null;
  failures?: number;
}) => ({
  lastAttemptAt: null,
  lastSuccessAt: null,
  failures: patch.failures ?? 0,
  lastError: null,
  nextRunAt: patch.nextRunAt === undefined ? new Date() : patch.nextRunAt,
  backfilledFrom: null,
  startedAt: patch.startedAt ?? null,
});

describe('sourceStatus', () => {
  const now = new Date('2026-12-27T12:00:00Z');

  it('tells paused, running, queued, failing and healthy sources apart', () => {
    expect(sourceStatus(false, stateAt({}), now)).toBe('paused');
    expect(
      sourceStatus(
        true,
        stateAt({ startedAt: new Date('2026-12-27T11:59:00Z') }),
        now,
      ),
    ).toBe('running');
    expect(sourceStatus(true, stateAt({ nextRunAt: null }), now)).toBe(
      'queued',
    );
    expect(sourceStatus(true, null, now)).toBe('queued');
    expect(sourceStatus(true, stateAt({ failures: 2 }), now)).toBe('failing');
    expect(sourceStatus(true, stateAt({}), now)).toBe('healthy');
  });

  it('stops calling a run running once it is clearly stuck', () => {
    const stuck = stateAt({ startedAt: new Date('2026-12-27T11:00:00Z') });
    expect(sourceStatus(true, stuck, now)).toBe('healthy');
  });
});
