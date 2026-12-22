import { describe, expect, it } from 'vitest';

import {
  createCategorySchema,
  createEntrySchema,
  createFamilySchema,
  importEntriesSchema,
  updateCategorySchema,
  updateEntrySchema,
} from './library.schemas';
import {
  duplicates,
  headerKind,
  humanize,
  labelsOf,
  sourceProblem,
  titleOf,
} from './library.logic';

const entry = (overrides: Record<string, unknown> = {}) =>
  createEntrySchema.parse({
    family: 'indicator',
    slug: 'swing-levels',
    category: 'levels',
    name: 'Swing levels',
    source: 'indicator "Swing levels"\nshow close\n',
    ...overrides,
  });

describe('library entries', () => {
  it('reads the title and the script kind from the source header', () => {
    expect(titleOf('tool "Trend line" { overlay: true }')).toBe('Trend line');
    expect(titleOf('indicator("Python style", overlay=True)')).toBe(
      'Python style',
    );
    expect(headerKind('// note\nstrategy "S"\n')).toBe('strategy');
    expect(headerKind('show close')).toBeUndefined();
  });

  it('accepts a source whose header matches the family script kind', () => {
    expect(sourceProblem(entry().source, 'indicator')).toBeUndefined();
  });

  it('rejects a source declaring another kind or none', () => {
    expect(sourceProblem(entry().source, 'tool')).toMatch(
      /declares a indicator/,
    );
    expect(sourceProblem('show close', 'indicator')).toMatch(/must start with/);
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
    expect(() => entry({ family: 'Tools' })).toThrow();
  });

  it('finds repeated family and slug pairs in a batch', () => {
    const batch = [
      entry(),
      entry(),
      entry({ family: 'tool', source: 'tool "T"' }),
    ];
    expect(duplicates(batch)).toEqual(['indicator:swing-levels']);
  });

  it('requires at least one field to update and at least one entry to import', () => {
    expect(() => updateEntrySchema.parse({})).toThrow();
    expect(() => importEntriesSchema.parse({ entries: [] })).toThrow();
  });
});

describe('families and categories', () => {
  it('describes a family with a script kind and labels per language', () => {
    expect(
      createFamilySchema.parse({
        slug: 'tool',
        scriptKind: 'tool',
        name: 'Drawing tools',
        labels: { en: 'Drawing tools', fr: 'Outils de dessin' },
      }),
    ).toMatchObject({ sortOrder: 0, icon: null });
    expect(() =>
      createFamilySchema.parse({ slug: 'x', scriptKind: 'macro', name: 'X' }),
    ).toThrow();
  });

  it('accepts labels only for language codes', () => {
    expect(() =>
      createCategorySchema.parse({
        family: 'indicator',
        slug: 'levels',
        name: 'Levels',
        labels: { French: 'Niveaux' },
      }),
    ).toThrow();
    expect(
      createCategorySchema.parse({
        family: 'indicator',
        slug: 'levels',
        name: 'Levels',
        labels: { fr: 'Niveaux' },
      }).labels,
    ).toEqual({ fr: 'Niveaux' });
  });

  it('requires a change to update a category', () => {
    expect(() => updateCategorySchema.parse({})).toThrow();
    expect(updateCategorySchema.parse({ name: 'Levels' })).toEqual({
      name: 'Levels',
    });
  });

  it('turns a slug into a readable name', () => {
    expect(humanize('market-structure')).toBe('Market structure');
  });

  it('keeps only text labels from stored data', () => {
    expect(labelsOf({ en: 'A', fr: 3 })).toEqual({ en: 'A' });
    expect(labelsOf(null)).toEqual({});
    expect(labelsOf(['x'])).toEqual({});
  });
});
