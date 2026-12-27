const CODES = new Set(
  'USD EUR GBP JPY CHF CAD AUD NZD SEK NOK DKK PLN CZK HUF RON BGN TRY ZAR MXN BRL CNY CNH HKD SGD KRW INR THB IDR MYR PHP TWD ILS AED SAR MGA MAD TND EGP NGN KES XOF XAF'.split(
    ' ',
  ),
);

export const letters = (symbol: string): string =>
  symbol.toUpperCase().replaceAll(/[^A-Z0-9]/g, '');

export const symbolCurrency = (symbol: string): string | undefined => {
  const quote = /^[A-Z0-9]{3,5}([A-Z]{3})$/.exec(letters(symbol))?.[1];
  return quote !== undefined && CODES.has(quote) ? quote : undefined;
};

export interface RateStep {
  symbol: string;
  inverse: boolean;
}

const BRIDGES = ['USD', 'EUR'];

const step = (
  from: string,
  to: string,
  known: ReadonlySet<string>,
): RateStep | undefined => {
  if (known.has(from + to)) return { symbol: from + to, inverse: false };
  if (known.has(to + from)) return { symbol: to + from, inverse: true };
  return undefined;
};

export const ratePath = (
  from: string,
  to: string,
  known: ReadonlySet<string>,
): RateStep[] | undefined => {
  if (from === to) return [];
  const direct = step(from, to, known);
  if (direct) return [direct];
  for (const bridge of BRIDGES) {
    const first = step(from, bridge, known);
    const second = step(bridge, to, known);
    if (first && second) return [first, second];
  }
  return undefined;
};
