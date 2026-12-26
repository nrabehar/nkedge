const RELATIVE_TOLERANCE = 1e-7;

export const nearly = (a: number, b: number): boolean =>
  Math.abs(a - b) <= RELATIVE_TOLERANCE * Math.max(1, Math.abs(a), Math.abs(b));

export const sameOptional = (
  a: number | undefined,
  b: number | undefined,
): boolean => (a === undefined || b === undefined ? a === b : nearly(a, b));
