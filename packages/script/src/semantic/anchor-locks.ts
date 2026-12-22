import type { AnchorLock } from './symbols';

type Point = readonly [number, number];

export const constrainAnchors = (
  anchors: Readonly<Record<string, Point>>,
  locks: Readonly<Record<string, AnchorLock | undefined>>,
): Record<string, [number, number]> => {
  const result: Record<string, [number, number]> = {};
  for (const [name, point] of Object.entries(anchors)) {
    result[name] = [point[0], point[1]];
  }
  const latest = Math.max(
    ...Object.values(result).map((point) => point[0]),
    Number.NEGATIVE_INFINITY,
  );
  for (const [name, lock] of Object.entries(locks)) {
    const base = lock ? result[lock.along] : undefined;
    if (lock && base && !result[name]) {
      result[name] = [lock.axis === 'time' ? latest : base[0], base[1]];
    }
  }
  for (const [name, lock] of Object.entries(locks)) {
    const own = result[name];
    const base = lock ? result[lock.along] : undefined;
    if (!lock || !own || !base) continue;
    result[name] =
      lock.axis === 'price' ? [base[0], own[1]] : [own[0], base[1]];
  }
  return result;
};
