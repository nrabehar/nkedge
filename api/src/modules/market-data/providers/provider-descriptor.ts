import { ProviderError } from './provider-error';

interface ProviderField {
  key: string;
  label: string;
  secret: boolean;
  required: boolean;
}

interface ProviderResolution {
  code: string;
  native: string;
}

export interface ProviderDescriptor {
  type: string;
  label: string;
  environments: Readonly<Record<string, string>>;
  fields: readonly ProviderField[];
  resolutions: readonly ProviderResolution[];
}

export interface ProviderDescriptorView {
  type: string;
  label: string;
  environments: string[];
  fields: readonly ProviderField[];
  resolutions: readonly string[];
}

export const describe = (
  descriptor: ProviderDescriptor,
): ProviderDescriptorView => ({
  type: descriptor.type,
  label: descriptor.label,
  environments: Object.keys(descriptor.environments),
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

export const hostFor = (
  descriptor: ProviderDescriptor,
  environment: string,
): string => {
  const host = descriptor.environments[environment];
  if (host === undefined) {
    throw new ProviderError(
      descriptor.type,
      'rejected',
      `unknown environment ${environment}`,
    );
  }
  return host;
};
