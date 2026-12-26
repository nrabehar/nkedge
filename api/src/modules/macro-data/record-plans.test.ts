import { describe, expect, it } from 'vitest';

import type { CalendarEvent } from '#/macro-sources';
import { decodeMacroChange, encodeMacroChange } from './macro-events';
import { mergeMacroSettings, readMacroSettings } from './macro-settings';
import { planEvent, planObservation, type StoredEvent } from './record-plans';

const NOW = new Date('2026-12-15T13:30:05Z');

const event = (patch: Partial<CalendarEvent> = {}): CalendarEvent => ({
  externalId: '1',
  code: 'ECONOMICS:USCPI',
  title: 'CPI',
  subject: 'USD',
  importance: 3,
  scheduledAt: new Date('2026-12-15T13:30:00Z'),
  period: 'Nov',
  unit: '%',
  actual: null,
  forecast: 0.3,
  previous: 0.2,
  ...patch,
});

const SEEN = new Date('2026-12-14T09:00:00Z');

const stored = (patch: Partial<StoredEvent> = {}): StoredEvent => ({
  ...event(),
  firstActual: null,
  actualAt: null,
  consensus: 0.3,
  consensusAt: SEEN,
  ...patch,
});

describe('event plans', () => {
  it('stamps a live actual with the moment it was first seen', () => {
    const next = planEvent(stored(), event({ actual: 0.4 }), NOW);
    expect(next).toMatchObject({
      actual: 0.4,
      firstActual: 0.4,
      actualAt: NOW,
    });
  });

  it('stamps a historical actual with its release time', () => {
    const later = new Date('2026-12-20T00:00:00Z');
    const next = planEvent(undefined, event({ actual: 0.4 }), later);
    expect(next?.actualAt).toEqual(new Date('2026-12-15T13:30:00Z'));
  });

  it('keeps the first published actual when the source revises it', () => {
    const before = stored({ actual: 0.4, firstActual: 0.4, actualAt: NOW });
    const next = planEvent(before, event({ actual: 0.5 }), new Date());
    expect(next).toMatchObject({
      actual: 0.5,
      firstActual: 0.4,
      actualAt: NOW,
    });
  });

  it('does not forget an actual a source stops sending', () => {
    const before = stored({ actual: 0.4, firstActual: 0.4, actualAt: NOW });
    expect(planEvent(before, event(), new Date())).toBeUndefined();
  });

  it('skips unchanged events and catches a rescheduled one', () => {
    expect(planEvent(stored(), event(), NOW)).toBeUndefined();
    const moved = new Date('2026-12-16T13:30:00Z');
    expect(
      planEvent(stored(), event({ scheduledAt: moved }), NOW),
    ).toMatchObject({ scheduledAt: moved });
  });
});

describe('consensus plans', () => {
  it('records the consensus seen before the release', () => {
    expect(planEvent(undefined, event(), NOW)).toMatchObject({
      consensus: 0.3,
      consensusAt: NOW,
    });
  });

  it('follows consensus changes until the release', () => {
    expect(planEvent(stored(), event({ forecast: 0.2 }), NOW)).toMatchObject({
      consensus: 0.2,
      consensusAt: NOW,
    });
  });

  it('freezes the consensus once the actual is out', () => {
    const next = planEvent(
      stored(),
      event({ actual: 0.4, forecast: 0.4 }),
      NOW,
    );
    expect(next).toMatchObject({ consensus: 0.3, consensusAt: SEEN });
  });

  it('marks a consensus first seen after the release as untrusted', () => {
    const later = new Date('2026-12-20T00:00:00Z');
    const next = planEvent(undefined, event({ actual: 0.4 }), later);
    expect(next).toMatchObject({ consensus: 0.3, consensusAt: null });
  });
});

describe('observation plans', () => {
  const period = new Date('2026-12-01T00:00:00Z');

  it('uses the estimated publication time for history', () => {
    const now = new Date('2026-12-20T00:00:00Z');
    expect(planObservation(undefined, { period, value: 4 }, 48, now)).toEqual({
      value: 4,
      firstValue: 4,
      availableAt: new Date('2026-12-03T00:00:00Z'),
      revisedAt: null,
    });
  });

  it('never claims a fresh value was known before it was seen', () => {
    const now = new Date('2026-12-01T03:00:00Z');
    expect(
      planObservation(undefined, { period, value: 4 }, 0, now)?.availableAt,
    ).toEqual(now);
  });

  it('prefers the availability a connector reports', () => {
    const now = new Date('2026-12-20T00:00:00Z');
    const availableAt = new Date('2026-12-04T21:00:00Z');
    expect(
      planObservation(undefined, { period, value: 1, availableAt }, 0, now)
        ?.availableAt,
    ).toEqual(availableAt);
  });

  it('records revisions but keeps the first value', () => {
    const before = {
      value: 4,
      firstValue: 4,
      availableAt: period,
      revisedAt: null,
    };
    const now = new Date('2026-12-21T00:00:00Z');
    expect(
      planObservation(before, { period, value: 4 }, 0, now),
    ).toBeUndefined();
    expect(planObservation(before, { period, value: 4.1 }, 0, now)).toEqual({
      ...before,
      value: 4.1,
      revisedAt: now,
    });
  });
});

describe('macro settings and changes', () => {
  it('falls back to defaults on bad stored values and rejects bad patches', () => {
    const settings = readMacroSettings({ burstEverySeconds: -1 });
    expect(settings.burstEverySeconds).toBe(5);
    expect(mergeMacroSettings(settings, { lookaheadDays: 0 })).toBe(
      'invalid_macro_settings',
    );
    expect(mergeMacroSettings(settings, { lookaheadDays: 7 })).toMatchObject({
      lookaheadDays: 7,
    });
  });

  it('round-trips change messages and drops garbage', () => {
    const change = { kind: 'event', id: 'x' } as const;
    expect(decodeMacroChange(encodeMacroChange(change))).toEqual(change);
    expect(decodeMacroChange('{')).toBeUndefined();
    expect(decodeMacroChange('{"kind":"nope","id":"x"}')).toBeUndefined();
  });
});
