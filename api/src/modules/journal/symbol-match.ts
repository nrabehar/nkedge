import { letters } from './currencies';

const SAME: readonly (readonly string[])[] = [
  ['GOLD', 'XAUUSD', 'XAU'],
  ['SILVER', 'XAGUSD', 'XAG'],
  ['US100', 'NAS100', 'USTEC', 'USTECH100', 'NDX100', 'NASDAQ100', 'NQ100'],
  ['US500', 'SPX500', 'SP500', 'USA500'],
  ['US30', 'DJ30', 'WS30', 'DJI30', 'USA30'],
  ['DE40', 'GER40', 'DAX40', 'GER30', 'DE30'],
  ['UK100', 'FTSE100'],
  ['OILCRUDE', 'USOIL', 'WTI', 'XTIUSD', 'CRUDEOIL'],
  ['OILBRENT', 'UKOIL', 'BRENT', 'XBRUSD'],
];

const aliasesOf = (symbol: string): readonly string[] =>
  SAME.find((group) => group.includes(symbol)) ?? [symbol];

export const matchSymbol = (
  symbol: string,
  known: readonly string[],
): string | undefined => {
  const wanted = letters(symbol);
  if (!wanted) return undefined;
  const byLetters = new Map(known.map((item) => [letters(item), item]));
  const exact = aliasesOf(wanted)
    .map((alias) => byLetters.get(alias))
    .find((item) => item !== undefined);
  if (exact !== undefined) return exact;
  const base = letters(symbol.split(/[.#_-]/).find(Boolean) ?? '');
  const candidates = [base, wanted.slice(0, 6)].filter(
    (item) => item.length >= 4 && item !== wanted,
  );
  return candidates
    .flatMap((candidate) => aliasesOf(candidate))
    .map((alias) => byLetters.get(alias))
    .find((item) => item !== undefined);
};
