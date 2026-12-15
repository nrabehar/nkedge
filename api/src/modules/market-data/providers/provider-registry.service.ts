import { Injectable } from '@nestjs/common';
import type { z } from 'zod';

import { validationException } from '@common/errors/validation.exception';
import type { ProviderType } from '#/market-data/market-data.types';
import { capitalConfigSchema } from './capital/capital.schemas';
import { CapitalProvider } from './capital/capital.provider';
import type { MarketDataProvider } from './market-data-provider';
import { OandaProvider } from './oanda/oanda.provider';
import { oandaConfigSchema } from './oanda/oanda.schemas';

const parseConfig = <T>(schema: z.ZodType<T>, config: unknown): T => {
  const result = schema.safeParse(config);
  if (!result.success) throw validationException(result.error.issues);
  return result.data;
};

const FACTORIES: Record<ProviderType, (config: unknown) => MarketDataProvider> =
  {
    capital: (config) =>
      new CapitalProvider(parseConfig(capitalConfigSchema, config)),
    oanda: (config) =>
      new OandaProvider(parseConfig(oandaConfigSchema, config)),
  };

@Injectable()
export class ProviderRegistry {
  create(type: ProviderType, config: unknown): MarketDataProvider {
    return FACTORIES[type](config);
  }
}
