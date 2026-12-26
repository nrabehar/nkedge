import type { BiasSettings } from './bias-settings';

export interface SubjectPair {
  base: string;
  quote: string;
}

const CODE = /^[A-Z]{3}$/;

export const pairOf = (
  symbol: string,
  aliases: BiasSettings['aliases'],
): SubjectPair | undefined => {
  const clean = symbol.toUpperCase().replaceAll(/[^A-Z0-9_]/g, '');
  const alias = aliases[clean];
  if (alias) return alias;
  if (clean.length !== 6) return undefined;
  const base = clean.slice(0, 3);
  const quote = clean.slice(3);
  return CODE.test(base) && CODE.test(quote) && base !== quote
    ? { base, quote }
    : undefined;
};
