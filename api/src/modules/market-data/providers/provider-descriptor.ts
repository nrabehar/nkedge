import { ProviderError } from './provider-error';

interface ProviderField {
  key: string;
  label: string;
  secret: boolean;
  required: boolean;
  default?: string;
  suggestions?: readonly string[];
}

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
}

export interface ProviderDescriptorView {
  type: string;
  label: string;
  logo?: string;
  fields: readonly ProviderField[];
  resolutions: readonly string[];
}

export const describe = (
  descriptor: ProviderDescriptor,
): ProviderDescriptorView => ({
  type: descriptor.type,
  label: descriptor.label,
  ...(descriptor.logo === undefined ? {} : { logo: descriptor.logo }),
  fields: descriptor.fields,
  resolutions: descriptor.resolutions.map((item) => item.code),
});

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
