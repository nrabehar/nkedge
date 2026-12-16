export class RefCounter {
  private readonly counts = new Map<string, number>();

  retain(keys: readonly string[]): boolean {
    let added = false;
    for (const key of new Set(keys)) {
      const count = this.counts.get(key) ?? 0;
      this.counts.set(key, count + 1);
      added ||= count === 0;
    }
    return added;
  }

  release(keys: readonly string[]): boolean {
    let removed = false;
    for (const key of new Set(keys)) {
      const count = this.counts.get(key);
      if (count === undefined) continue;
      if (count <= 1) {
        this.counts.delete(key);
        removed = true;
      } else {
        this.counts.set(key, count - 1);
      }
    }
    return removed;
  }

  keys(): string[] {
    return [...this.counts.keys()];
  }
}

export const sameSet = (
  a: ReadonlySet<string>,
  b: ReadonlySet<string>,
): boolean => a.size === b.size && [...a].every((item) => b.has(item));

export const nextDelay = (current: number, max: number): number =>
  Math.min(current * 2, max);

export const instrumentFor = (
  symbols: ReadonlyMap<string, string>,
  symbol: string,
): string | undefined => {
  const exact = symbols.get(symbol);
  if (exact !== undefined) return exact;
  const wanted = symbol.toUpperCase();
  for (const [key, id] of symbols) {
    if (key.toUpperCase() === wanted) return id;
  }
  return undefined;
};
