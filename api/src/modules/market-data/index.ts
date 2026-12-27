export { MarketDataModule } from './market-data.module';
export {
  LIVE_RESOLUTIONS,
  SECOND_RESOLUTION,
  TICK_RESOLUTION,
  isCalendarResolution,
  parseResolution,
  resolutionSchema,
  resolutionSeconds,
  stepMs,
  tickCount,
} from './market-data.types';
export type {
  Candle,
  CandleRequest,
  InstrumentDetails,
  InstrumentInfo,
  MarketStatus,
  Resolution,
} from './market-data.types';
export type { MarketDataProvider } from './providers/market-data-provider';
export {
  categoryOf,
  collectableResolutions,
  liveResolutions,
  providerResolutions,
} from './providers/provider-descriptor';
export type {
  InstrumentCategory,
  ProviderDescriptor,
  ProviderDescriptorView,
} from './providers/provider-descriptor';
export { ProviderError } from './providers/provider-error';
export { ProviderRegistry } from './providers/provider-registry.service';
export { streamingUrl } from './providers/streaming';
