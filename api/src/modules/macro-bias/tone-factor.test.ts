import { describe, expect, it } from 'vitest';

import { readBiasSettings } from './bias-settings';
import { toneAt } from './tone-factor';
import { documentKnownAt, pickTones } from './tone-pick';

const DAY = 86_400_000;
const T0 = Date.parse('2026-12-01T00:00:00Z');
const SETTINGS = readBiasSettings({}).tone;

const tone = (patch: object) => ({
  subject: 'USD',
  kind: 'statement',
  title: 'FOMC statement',
  knownAt: T0,
  score: 0.6,
  confidence: 1,
  ...patch,
});

describe('tone factor', () => {
  it('averages recent documents weighted by kind and decay', () => {
    const value = toneAt(
      [tone({}), tone({ kind: 'speech', score: -0.6, knownAt: T0 + DAY })],
      T0 + DAY,
      SETTINGS,
    ).get('USD')?.value;
    expect(value).toBeGreaterThan(0);
    expect(value).toBeLessThan(0.6);
  });

  it('ignores documents not yet known or too old', () => {
    expect(toneAt([tone({ knownAt: T0 + DAY })], T0, SETTINGS).size).toBe(0);
    expect(toneAt([tone({})], T0 + 61 * DAY, SETTINGS).size).toBe(0);
  });
});

describe('tone pick', () => {
  const document = {
    id: 'd',
    subject: 'EUR',
    kind: 'decision',
    title: 'Monetary policy decisions',
    publishedAt: new Date(T0),
    seenAt: new Date(T0 + 60_000),
  };

  it('prefers the AI reading when asked and falls back to the lexicon', () => {
    const rows = [
      { method: 'lexicon', score: 0.2, confidence: 0.5, document },
      { method: 'ai', score: 0.7, confidence: 0.9, document },
    ];
    expect(pickTones(rows, true)[0]?.score).toBe(0.7);
    expect(pickTones(rows, false)[0]?.score).toBe(0.2);
    expect(pickTones(rows.slice(0, 1), true)[0]?.score).toBe(0.2);
  });

  it('dates live documents when seen and history when published', () => {
    expect(documentKnownAt(new Date(T0), new Date(T0 + 60_000))).toBe(
      T0 + 60_000,
    );
    expect(documentKnownAt(new Date(T0), new Date(T0 + 30 * DAY))).toBe(T0);
  });
});
