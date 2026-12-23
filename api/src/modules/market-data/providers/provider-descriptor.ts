import { LIVE_RESOLUTIONS } from '#/market-data/market-data.types';
import { ProviderError } from './provider-error';

interface ProviderField {
  key: string;
  label: string;
  secret: boolean;
  required: boolean;
  default?: string;
  suggestions?: readonly string[];
}

const INSTRUMENT_CATEGORIES = [
  'stocks',
  'funds',
  'futures',
  'forex',
  'crypto',
  'indices',
  'bonds',
  'commodities',
  'cfd',
] as const;

export type InstrumentCategory = (typeof INSTRUMENT_CATEGORIES)[number];

interface ProviderResolution {
  code: string;
  native: string;
}

export interface ProviderDescriptor {
  type: string;
  label: string;
  logo?: string;
  fields: readonly ProviderField[];
  resolutions: readonly ProviderResolution[];
  quotes: boolean;
  categories?: Readonly<Record<string, InstrumentCategory>>;
}

export interface ProviderDescriptorView {
  type: string;
  label: string;
  logo?: string;
  fields: readonly ProviderField[];
  resolutions: readonly string[];
  live: readonly string[];
}

export const providerResolutions = (
  descriptor: ProviderDescriptor,
): readonly string[] => descriptor.resolutions.map((item) => item.code);

export const liveResolutions = (
  descriptor: ProviderDescriptor,
): readonly string[] =>
  descriptor.quotes
    ? LIVE_RESOLUTIONS.filter(
        (code) => !providerResolutions(descriptor).includes(code),
      )
    : [];

export const collectableResolutions = (
  descriptor: ProviderDescriptor,
): readonly string[] => [
  ...providerResolutions(descriptor),
  ...liveResolutions(descriptor),
];

export const describe = (
  descriptor: ProviderDescriptor,
): ProviderDescriptorView => ({
  type: descriptor.type,
  label: descriptor.label,
  ...(descriptor.logo === undefined ? {} : { logo: descriptor.logo }),
  fields: descriptor.fields,
  resolutions: providerResolutions(descriptor),
  live: liveResolutions(descriptor),
});

export const categoryOf = (
  descriptor: ProviderDescriptor | undefined,
  type: string,
): InstrumentCategory | undefined => descriptor?.categories?.[type];

export const nativeResolution = (
  descriptor: ProviderDescriptor,
  code: string,
): string => {
  const found = descriptor.resolutions.find((item) => item.code === code);
  if (!found) {
    throw new ProviderError(
      descriptor.type,
      'rejected',
      `resolution ${code} is not supported`,
    );
  }
  return found.native;
};

export const baseUrlOf = (
  descriptor: ProviderDescriptor,
  config: { baseUrl?: string | undefined },
): string => {
  const url =
    config.baseUrl ??
    descriptor.fields.find((field) => field.key === 'baseUrl')?.default;
  if (url === undefined || url === '') {
    throw new ProviderError(descriptor.type, 'rejected', 'no base url');
  }
  return url.replace(/\/+$/, '');
};
