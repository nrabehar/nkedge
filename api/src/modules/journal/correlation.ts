export interface DayClose {
  day: number;
  close: number;
}

const MIN_DAYS = 15;

const returnsByDay = (closes: readonly DayClose[]): Map<number, number> =>
  new Map(
    closes.flatMap((item, index) => {
      const previous = closes[index - 1];
      return previous && previous.close > 0 && item.close > 0
        ? [[item.day, Math.log(item.close / previous.close)] as const]
        : [];
    }),
  );

const mean = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

export const correlation = (
  a: readonly DayClose[],
  b: readonly DayClose[],
): number | null => {
  const other = returnsByDay(b);
  const pairs = [...returnsByDay(a)].flatMap(([day, value]) => {
    const match = other.get(day);
    return match === undefined ? [] : [[value, match] as const];
  });
  if (pairs.length < MIN_DAYS) return null;
  const meanA = mean(pairs.map(([value]) => value));
  const meanB = mean(pairs.map(([, value]) => value));
  let both = 0;
  let squareA = 0;
  let squareB = 0;
  for (const [x, y] of pairs) {
    both += (x - meanA) * (y - meanB);
    squareA += (x - meanA) ** 2;
    squareB += (y - meanB) ** 2;
  }
  const scale = Math.sqrt(squareA * squareB);
  return scale > 0 ? both / scale : null;
};
