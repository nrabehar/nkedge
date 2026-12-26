import { createHash } from 'node:crypto';

const ENGINE_VERSION = 1;

export interface FingerprintInput {
  source: string;
  libraries: Readonly<Record<string, string>>;
  params: Readonly<Record<string, unknown>>;
  resolution: string;
}

const sortedEntries = (
  record: Readonly<Record<string, unknown>>,
): [string, unknown][] =>
  Object.entries(record).toSorted(([a], [b]) => a.localeCompare(b));

export const fingerprint = (input: FingerprintInput): string =>
  createHash('sha256')
    .update(
      JSON.stringify([
        ENGINE_VERSION,
        input.source,
        sortedEntries(input.libraries),
        sortedEntries(input.params),
        input.resolution,
      ]),
    )
    .digest('hex');
