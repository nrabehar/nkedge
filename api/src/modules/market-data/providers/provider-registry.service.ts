import { Injectable } from '@nestjs/common';
import type { z } from 'zod';

import { validationException } from '@common/errors/validation.exception';
import type { ProviderType } from '#/market-data/market-data.types';
import { capitalConfigSchema } from './capital/capital.schemas';
import { CapitalProvider, capitalDescriptor } from './capital/capital.provider';
import type { MarketDataProvider } from './market-data-provider';
import { OandaProvider, oandaDescriptor } from './oanda/oanda.provider';
import { oandaConfigSchema } from './oanda/oanda.schemas';
import {
  describe,
  type ProviderDescriptor,
  type ProviderDescriptorView,
} from './provider-descriptor';

const parseConfig = <T>(schema: z.ZodType<T>, config: unknown): T => {
  const result = schema.safeParse(config);
  if (!result.success) throw validationException(result.error.issues);
  return result.data;
};

interface Registration {
  descriptor: ProviderDescriptor;
  create: (config: unknown) => MarketDataProvider;
}

const REGISTRATIONS: readonly Registration[] = [
  {
    descriptor: capitalDescriptor,
    create: (config) =>
      new CapitalProvider(parseConfig(capitalConfigSchema, config)),
  },
  {
    descriptor: oandaDescriptor,
    create: (config) =>
      new OandaProvider(parseConfig(oandaConfigSchema, config)),
  },
];

@Injectable()
export class ProviderRegistry {
  descriptors(): ProviderDescriptorView[] {
    return REGISTRATIONS.map((item) => describe(item.descriptor));
  }

  descriptor(type: ProviderType): ProviderDescriptor | undefined {
    return REGISTRATIONS.find((item) => item.descriptor.type === type)
      ?.descriptor;
  }

  create(type: ProviderType, config: unknown): MarketDataProvider {
    const found = REGISTRATIONS.find((item) => item.descriptor.type === type);
    if (!found) throw new Error(`unknown provider ${type}`);
    return found.create(config);
  }
}
