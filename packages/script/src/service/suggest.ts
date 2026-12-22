import type { Analysis } from '../semantic/symbols';
import { listFunctions, listValues } from '../stdlib/registry';

const distance = (a: string, b: string): number => {
  const rows: number[][] = Array.from(
    { length: a.length + 1 },
    (_unused, row) =>
      Array.from({ length: b.length + 1 }, (_other, column) =>
        row === 0 ? column : column === 0 ? row : 0,
      ),
  );
  const cell = (row: number, column: number): number =>
    rows[row]?.[column] ?? 0;
  for (let row = 1; row <= a.length; row += 1) {
    for (let column = 1; column <= b.length; column += 1) {
      const same = a[row - 1] === b[column - 1] ? 0 : 1;
      let best = Math.min(
        cell(row - 1, column) + 1,
        cell(row, column - 1) + 1,
        cell(row - 1, column - 1) + same,
      );
      if (
        row > 1 &&
        column > 1 &&
        a[row - 1] === b[column - 2] &&
        a[row - 2] === b[column - 1]
      ) {
        best = Math.min(best, cell(row - 2, column - 2) + 1);
      }
      const line = rows[row];
      if (line) line[column] = best;
    }
  }
  return cell(a.length, b.length);
};

const declared = (analysis: Analysis): string[] => {
  const names = new Set<string>();
  for (const symbols of analysis.declarations.values()) {
    for (const symbol of symbols) names.add(symbol.name);
  }
  for (const symbol of analysis.functions.values()) names.add(symbol.name);
  return [...names];
};

export const suggestNames = (
  analysis: Analysis,
  unknown: string,
  limit = 3,
): string[] => {
  const pool = new Set<string>([
    ...declared(analysis),
    ...listValues().map((item) => item.name),
    ...listFunctions().map((item) => item.name),
  ]);
  const allowed = Math.max(1, Math.floor(unknown.length / 3));
  return [...pool]
    .map((name) => ({
      name,
      score: distance(name.toLowerCase(), unknown.toLowerCase()),
    }))
    .filter((item) => item.score <= allowed && item.name !== unknown)
    .toSorted((a, b) => a.score - b.score || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map((item) => item.name);
};

export const unknownName = (message: string): string | undefined =>
  /^Unknown name '([^']+)'/.exec(message)?.[1];
