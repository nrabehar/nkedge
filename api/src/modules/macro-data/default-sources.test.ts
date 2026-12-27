import { describe, expect, it } from 'vitest';

import type { SeriesPreset } from '#/macro-sources';
import {
  DEFAULT_SOURCES,
  missingDefaults,
  missingPresets,
  presetKeys,
} from './default-sources';

const preset = (ref: string): SeriesPreset => ({
  ref,
  name: ref,
  subject: 'USD',
  kind: 'volatility',
  unit: 'pts',
});
const presetsOf = (connector: string): SeriesPreset[] =>
  connector === 'cboe' ? [preset('VIX'), preset('SKEW')] : [];

const names = (list: readonly { name: string }[]): string[] =>
  list.map((item) => item.name);

describe('default sources', () => {
  it('installs every default on an empty setup', () => {
    expect(missingDefaults(DEFAULT_SOURCES, [], [])).toHaveLength(
      DEFAULT_SOURCES.length,
    );
  });

  it('adds only the defaults a newer version brings', () => {
    const existing = DEFAULT_SOURCES.filter(
      (item) => item.connector !== 'gpr',
    ).map((item) => ({ ...item }));
    expect(names(missingDefaults(DEFAULT_SOURCES, [], existing))).toEqual([
      'Geopolitical risk',
    ]);
  });

  it('never brings back a default the admin removed', () => {
    const installed = names(DEFAULT_SOURCES);
    expect(missingDefaults(DEFAULT_SOURCES, installed, [])).toEqual([]);
  });

  it('treats a renamed source with the same setup as present', () => {
    const feed = DEFAULT_SOURCES.find((item) => item.connector === 'rss')!;
    const existing = [{ ...feed, name: 'My Fed feed' }];
    expect(names(missingDefaults([feed], [], existing))).toEqual([]);
    const other = [
      { ...feed, name: 'Other', config: { url: 'x', subject: 'USD' } },
    ];
    expect(names(missingDefaults([feed], [], other))).toEqual([feed.name]);
  });
});

describe('preset series', () => {
  const sources = [{ id: 's1', connector: 'cboe', refs: ['VIX'] }];

  it('adds a series a newer version brings to an existing source', () => {
    expect(missingPresets(sources, presetsOf, [])).toEqual([
      { sourceId: 's1', preset: preset('SKEW') },
    ]);
  });

  it('never brings back a series the admin removed', () => {
    const installed = presetKeys(sources, presetsOf);
    expect(installed).toEqual(['cboe:VIX', 'cboe:SKEW']);
    expect(
      missingPresets([{ ...sources[0], refs: [] }], presetsOf, installed),
    ).toEqual([]);
  });
});
