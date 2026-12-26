const CURRENCY_OF_COUNTRY: Readonly<Record<string, string>> = {
  US: 'USD',
  EU: 'EUR',
  EA: 'EUR',
  DE: 'EUR',
  FR: 'EUR',
  IT: 'EUR',
  ES: 'EUR',
  NL: 'EUR',
  GB: 'GBP',
  UK: 'GBP',
  JP: 'JPY',
  CH: 'CHF',
  CA: 'CAD',
  AU: 'AUD',
  NZ: 'NZD',
  CN: 'CNY',
  SE: 'SEK',
  NO: 'NOK',
  DK: 'DKK',
  MX: 'MXN',
  ZA: 'ZAR',
  TR: 'TRY',
  SG: 'SGD',
  HK: 'HKD',
  IN: 'INR',
  BR: 'BRL',
  KR: 'KRW',
  PL: 'PLN',
};

const CURRENCY = /^[A-Z]{3}$/;

export const economyOf = (code: string): string | undefined => {
  const upper = code.trim().toUpperCase();
  if (upper.length === 2) return CURRENCY_OF_COUNTRY[upper];
  return CURRENCY.test(upper) ? upper : undefined;
};
