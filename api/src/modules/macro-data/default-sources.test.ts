import { describe, expect, it } from 'vitest';

import { DEFAULT_SOURCES, missingDefaults } from './default-sources';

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
