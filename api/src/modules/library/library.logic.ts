import type { CreateEntry, ScriptKind } from './library.schemas';
import type { Labels } from './library.types';

const HEADER =
  /^\s*(?:indicator|strategy|library|tool)(?:\s+|\s*\(\s*)"((?:[^"\\]|\\.)*)"/m;

export const titleOf = (source: string): string | undefined =>
  HEADER.exec(source)?.[1];

export const headerKind = (source: string): ScriptKind | undefined => {
  const word = /^\s*(indicator|strategy|library|tool)\b/m.exec(source)?.[1];
  if (word === 'indicator' || word === 'strategy' || word === 'library') {
    return word;
  }
  return word === 'tool' ? 'tool' : undefined;
};

export const sourceProblem = (
  source: string,
  scriptKind: string,
): string | undefined => {
  const kind = headerKind(source);
  if (kind === undefined) {
    return 'the source must start with indicator, strategy, library or tool';
  }
  if (kind !== scriptKind) {
    return `the source declares a ${kind} but this family holds ${scriptKind} scripts`;
  }
  return undefined;
};

export const duplicates = (
  entries: readonly Pick<CreateEntry, 'family' | 'slug'>[],
): string[] => {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const entry of entries) {
    const key = `${entry.family}:${entry.slug}`;
    if (seen.has(key)) repeated.add(key);
    seen.add(key);
  }
  return [...repeated];
};

export const humanize = (slug: string): string => {
  const text = slug.replace(/-+/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const labelsOf = (value: unknown): Labels => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, item]) =>
      typeof item === 'string' ? [[key, item] as const] : [],
    ),
  );
};
