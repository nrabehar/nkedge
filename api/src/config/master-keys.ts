export const KEY_BYTES = 32;

export interface MasterKey {
  version: string;
  key: Buffer;
}

export const parseMasterKeys = (value: string): MasterKey[] =>
  value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const separator = entry.indexOf(':');
      const version = entry.slice(0, separator);
      const key = Buffer.from(entry.slice(separator + 1), 'base64');
      if (separator <= 0 || key.length !== KEY_BYTES) {
        throw new Error(
          'each vault master key must be "version:base64" of 32 bytes',
        );
      }
      return { version, key };
    });
