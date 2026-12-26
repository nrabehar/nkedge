const SCALES: Readonly<Record<string, number>> = {
  K: 1e3,
  M: 1e6,
  B: 1e9,
  T: 1e12,
};

const QUANTITY = /^([-+]?\d+(?:\.\d+)?)\s*([KMBT])?\s*%?$/i;

export const parseQuantity = (
  text: string | null | undefined,
): number | null => {
  if (text === null || text === undefined) return null;
  const cleaned = text.replaceAll(',', '').replace(/<|>/g, '').trim();
  const match = QUANTITY.exec(cleaned);
  if (!match) return null;
  const scale = match[2] ? (SCALES[match[2].toUpperCase()] ?? 1) : 1;
  return Number(match[1]) * scale;
};

export const parseNumber = (text: string | null | undefined): number | null => {
  if (text === null || text === undefined || text.trim() === '') return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
};

export const parseCsv = (text: string): string[][] =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .map((line) =>
      line.split(',').map((cell) => cell.trim().replace(/^"(.*)"$/, '$1')),
    );

export const utcDate = (year: number, month: number, day: number): Date =>
  new Date(Date.UTC(year, month - 1, day));

export const parseUsDate = (text: string): Date | undefined => {
  const [month, day, year] = text.split('/').map(Number);
  if (!month || !day || !year) return undefined;
  return utcDate(year, month, day);
};

export const isoDay = (date: Date): string => date.toISOString().slice(0, 10);

export const asList = (value: unknown): unknown[] => {
  if (value === undefined) return [];
  return Array.isArray(value) ? [...value] : [value];
};
