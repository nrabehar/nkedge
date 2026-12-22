import { isIP } from 'node:net';

export interface FeedRow {
  time: number;
  values: Record<string, number>;
}

const TIME_KEYS = ['time', 't', 'timestamp', 'date', 'datetime'] as const;
const LIST_KEYS = ['data', 'rows', 'results', 'items', 'values'] as const;

export const isAllowedHost = (
  hostname: string,
  allowed: readonly string[],
): boolean => {
  const host = hostname.toLowerCase();
  return allowed.some((entry) => host === entry || host.endsWith(`.${entry}`));
};

const inRange = (parts: readonly number[], prefix: readonly number[]) =>
  prefix.every((value, index) => parts[index] === value);

export const isPrivateAddress = (address: string): boolean => {
  const family = isIP(address);
  if (family === 4) {
    const parts = address.split('.').map(Number);
    const [first = 0, second = 0] = parts;
    return (
      first === 0 ||
      first === 10 ||
      first === 127 ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168) ||
      (first === 100 && second >= 64 && second <= 127) ||
      first >= 224 ||
      inRange(parts, [255, 255, 255, 255])
    );
  }
  if (family === 6) {
    const lower = address.toLowerCase();
    if (lower.startsWith('::ffff:')) {
      return isPrivateAddress(lower.slice('::ffff:'.length));
    }
    return (
      lower === '::' ||
      lower === '::1' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe8') ||
      lower.startsWith('fe9') ||
      lower.startsWith('fea') ||
      lower.startsWith('feb')
    );
  }
  return true;
};

const toMilliseconds = (value: unknown): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value < 100_000_000_000 ? value * 1000 : value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const numeric = Number(value);
    if (Number.isFinite(numeric)) return toMilliseconds(numeric);
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? undefined : parsed;
  }
  return undefined;
};

const toNumber = (value: unknown): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : undefined;
  }
  return undefined;
};

const listOf = (body: unknown): unknown[] => {
  if (Array.isArray(body)) return body;
  if (typeof body === 'object' && body !== null) {
    for (const key of LIST_KEYS) {
      const found: unknown = Reflect.get(body, key);
      if (Array.isArray(found)) return found;
    }
  }
  return [];
};

export const rowsOf = (body: unknown): FeedRow[] => {
  const rows: FeedRow[] = [];
  for (const item of listOf(body)) {
    if (typeof item !== 'object' || item === null) continue;
    const key = TIME_KEYS.find((name) => name in item);
    const time =
      key === undefined ? undefined : toMilliseconds(Reflect.get(item, key));
    if (time === undefined) continue;
    const values: Record<string, number> = {};
    for (const [name, raw] of Object.entries(item)) {
      if (name === key) continue;
      const value = toNumber(raw);
      if (value !== undefined) values[name] = value;
    }
    rows.push({ time, values });
  }
  return rows.toSorted((a, b) => a.time - b.time);
};
