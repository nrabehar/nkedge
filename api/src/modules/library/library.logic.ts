import type { CreateEntry } from './library.schemas';

const HEADER =
  /^\s*(?:indicator|strategy|library|tool)(?:\s+|\s*\(\s*)"((?:[^"\\]|\\.)*)"/m;

export const titleOf = (source: string): string | undefined =>
  HEADER.exec(source)?.[1];

export const headerKind = (source: string): CreateEntry['kind'] | undefined => {
  const word = /^\s*(indicator|strategy|library|tool)\b/m.exec(source)?.[1];
  if (word === 'indicator' || word === 'strategy' || word === 'library') {
    return word;
  }
  return word === 'tool' ? 'tool' : undefined;
};

export const sourceProblem = (entry: CreateEntry): string | undefined => {
  const kind = headerKind(entry.source);
  if (kind === undefined) {
    return 'the source must start with indicator, strategy, library or tool';
  }
  if (kind !== entry.kind) {
    return `the source declares a ${kind} but the entry is a ${entry.kind}`;
  }
  return undefined;
};

export const duplicates = (
  entries: readonly Pick<CreateEntry, 'kind' | 'slug'>[],
): string[] => {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const entry of entries) {
    const key = `${entry.kind}:${entry.slug}`;
    if (seen.has(key)) repeated.add(key);
    seen.add(key);
  }
  return [...repeated];
};
