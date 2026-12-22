import { describe, expect, it } from 'vitest';

import {
  createEntrySchema,
  importEntriesSchema,
  updateEntrySchema,
} from './library.schemas';
import {
  duplicates,
  headerKind,
  sourceProblem,
  titleOf,
} from './library.logic';

const entry = (overrides: Record<string, unknown> = {}) =>
  createEntrySchema.parse({
    kind: 'indicator',
    slug: 'swing-levels',
    category: 'levels',
    name: 'Swing levels',
    source: 'indicator "Swing levels"\nshow close\n',
    ...overrides,
  });

describe('library entries', () => {
  it('reads the title and the kind from the source header', () => {
    expect(titleOf('tool "Trend line" { overlay: true }')).toBe('Trend line');
    expect(titleOf('indicator("Python style", overlay=True)')).toBe(
      'Python style',
    );
    expect(headerKind('// note\nstrategy "S"\n')).toBe('strategy');
    expect(headerKind('show close')).toBeUndefined();
  });

  it('accepts a source whose header matches the entry kind', () => {
    expect(sourceProblem(entry())).toBeUndefined();
  });

  it('rejects a source declaring another kind or none', () => {
    expect(sourceProblem(entry({ kind: 'tool' }))).toMatch(
      /declares a indicator/,
    );
    expect(sourceProblem(entry({ source: 'show close' }))).toMatch(
      /must start with/,
    );
  });

  it('defaults an entry to enabled with no icon', () => {
    expect(entry()).toMatchObject({
      enabled: true,
      icon: null,
      seed: null,
      sortOrder: 0,
    });
  });

  it('rejects slugs that are not dashed lowercase words', () => {
    expect(() => entry({ slug: 'Swing Levels' })).toThrow();
    expect(() => entry({ category: 'a_b' })).toThrow();
  });

  it('finds repeated kind and slug pairs in a batch', () => {
    const batch = [
      entry(),
      entry(),
      entry({ kind: 'tool', source: 'tool "T"' }),
    ];
    expect(duplicates(batch)).toEqual(['indicator:swing-levels']);
  });

  it('requires at least one field to update and at least one entry to import', () => {
    expect(() => updateEntrySchema.parse({})).toThrow();
    expect(() => importEntriesSchema.parse({ entries: [] })).toThrow();
  });
});
