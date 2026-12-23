const DATASET = /^[a-z][a-z0-9_]{0,39}$/;
const SYMBOL = /^[A-Za-z0-9._:/-]{1,40}$/;

export const isDataset = (value: string): boolean => DATASET.test(value);

export const isSymbol = (value: string): boolean => SYMBOL.test(value);

export const fundamentalsAddress = (
  template: string,
  dataset: string,
  symbol: string,
): string | undefined => {
  if (template === '' || !isDataset(dataset) || !isSymbol(symbol)) {
    return undefined;
  }
  const address = template
    .replaceAll('{dataset}', encodeURIComponent(dataset))
    .replaceAll('{symbol}', encodeURIComponent(symbol));
  try {
    return new URL(address).protocol === 'https:' ? address : undefined;
  } catch {
    return undefined;
  }
};
