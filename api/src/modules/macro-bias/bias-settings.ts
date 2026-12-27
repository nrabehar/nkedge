import { z } from 'zod';

import {
  DEFAULT_DOVISH,
  DEFAULT_HAWKISH,
  DEFAULT_TONE_INSTRUCTIONS,
} from '#/macro-tone';

export const FACTORS = [
  'surprise',
  'rates',
  'expectations',
  'risk',
  'geo',
  'positioning',
  'funding',
  'anticipation',
  'tone',
] as const;
export type Factor = (typeof FACTORS)[number];

const subjectCode = z.string().trim().min(2).max(12).toUpperCase();
const seriesRef = z.string().trim().min(3).max(200);

const pairSchema = z.object({ base: subjectCode, quote: subjectCode });

const surpriseSchema = z.object({
  lookbackHours: z.int().min(1).max(2160),
  halfLifeHours: z.number().min(1).max(720),
  clip: z.number().min(0.5).max(10),
  minSamples: z.int().min(3).max(200),
  scale: z.number().min(0.1).max(20),
  importanceWeights: z.tuple([
    z.number().min(0).max(1),
    z.number().min(0).max(1),
    z.number().min(0).max(1),
    z.number().min(0).max(1),
  ]),
  inversePatterns: z.array(z.string().trim().min(2).max(60)).max(100),
  trustBackfilledConsensus: z.boolean(),
});

const ratesSchema = z.object({
  refs: z.array(seriesRef).max(100),
  horizonDays: z.int().min(1).max(365),
  scaleBp: z.number().min(1).max(500),
});

const expectationsSchema = z.object({
  scaleBp: z.number().min(1).max(500),
  maxAgeHours: z.int().min(1).max(720),
});

const riskSchema = z.object({
  refs: z.array(seriesRef).max(20),
  curves: z.array(z.object({ front: seriesRef, back: seriesRef })).max(10),
  lookbackDays: z.int().min(20).max(3650),
  havens: z.record(subjectCode, z.number().min(-2).max(2)),
});

const geoSchema = z.object({
  refs: z.array(seriesRef).max(20),
  lookbackDays: z.int().min(60).max(3650),
  smoothingDays: z.int().min(1).max(60),
  havens: z.record(subjectCode, z.number().min(-2).max(2)),
});

const positioningSchema = z.object({
  lookbackWeeks: z.int().min(26).max(520),
  extreme: z.number().min(1).max(40),
});

const fundingSchema = z.object({
  lookbackDays: z.int().min(30).max(1825),
  smoothingHours: z.int().min(1).max(168),
  extreme: z.number().min(1).max(40),
});

const isPattern = (value: string): boolean => {
  try {
    return Boolean(new RegExp(value, 'i'));
  } catch {
    return false;
  }
};

const anticipationSchema = z.object({
  horizonHours: z.int().min(1).max(720),
  maps: z
    .array(
      z.object({
        pattern: z.string().trim().min(2).max(120).refine(isPattern),
        ref: seriesRef,
        scale: z.number().min(0.01).max(10),
        sign: z.union([z.literal(1), z.literal(-1)]),
      }),
    )
    .max(50),
});

const validationSchema = z.object({
  enforce: z.boolean(),
  horizonsMinutes: z.array(z.int().min(5).max(43_200)).min(1).max(6),
  gateHorizonMinutes: z.int().min(5).max(43_200),
  sampleEveryMinutes: z.int().min(5).max(1440),
  lookbackDays: z.int().min(30).max(3650),
  folds: z.int().min(2).max(12),
  minPositiveFolds: z.int().min(1).max(12),
  minIc: z.number().min(0).max(0.5),
  minTStat: z.number().min(0).max(10),
  minSamples: z.int().min(30).max(1_000_000),
  everyHours: z.int().min(1).max(168),
});

const phrases = z.array(z.string().trim().min(2).max(80)).min(1).max(300);

const toneSchema = z.object({
  instructions: z.string().trim().min(20).max(4000),
  hawkish: phrases,
  dovish: phrases,
  lookbackDays: z.int().min(1).max(365),
  halfLifeDays: z.number().min(0.5).max(180),
  kindWeights: z.record(z.string().min(1).max(40), z.number().min(0).max(2)),
  useAi: z.boolean(),
  preferAi: z.boolean(),
  everySeconds: z.int().min(30).max(86_400),
  bodiesPerRun: z.int().min(0).max(100),
  aiPerRun: z.int().min(0).max(100),
});

const blackoutSchema = z.object({
  minImportance: z.int().min(1).max(3),
  beforeMinutes: z.int().min(0).max(240),
  afterMinutes: z.int().min(0).max(240),
});

const fields = {
  everySeconds: z.int().min(10).max(3600),
  retentionDays: z.int().min(7).max(3650),
  weights: z.record(z.enum(FACTORS), z.number().min(0).max(5)),
  surprise: surpriseSchema,
  rates: ratesSchema,
  expectations: expectationsSchema,
  risk: riskSchema,
  geo: geoSchema,
  positioning: positioningSchema,
  funding: fundingSchema,
  anticipation: anticipationSchema,
  tone: toneSchema,
  validation: validationSchema,
  blackout: blackoutSchema,
  aliases: z.record(z.string().trim().min(1).max(40).toUpperCase(), pairSchema),
};

const storedSchema = z.object(fields);

export type BiasSettings = z.infer<typeof storedSchema>;
export type FactorWeights = BiasSettings['weights'];
export type BlackoutSettings = BiasSettings['blackout'];
export type ToneSettings = BiasSettings['tone'];

export const biasSettingsPatchSchema = z.strictObject(fields).partial();
export type BiasSettingsPatch = z.infer<typeof biasSettingsPatchSchema>;

const DEFAULT_BIAS_SETTINGS: BiasSettings = {
  everySeconds: 60,
  retentionDays: 730,
  weights: {
    surprise: 1,
    rates: 1,
    expectations: 0.5,
    risk: 0.5,
    geo: 0.5,
    positioning: 0.5,
    funding: 0.5,
    anticipation: 0.5,
    tone: 0.5,
  },
  surprise: {
    lookbackHours: 240,
    halfLifeHours: 48,
    clip: 3,
    minSamples: 8,
    scale: 2,
    importanceWeights: [0, 0.25, 0.6, 1],
    inversePatterns: [
      'unemployment',
      'jobless',
      'claims',
      'claimant',
      'jobseekers',
    ],
    trustBackfilledConsensus: true,
  },
  rates: {
    refs: [
      'us-treasury:2 Yr',
      'ecb:YC/B.U2.EUR.4F.G_N_A.SV_C_YM.SR_2Y',
      'boe:IUDSNPY',
      'boc:BD.CDN.2YR.DQ.YLD',
      'boj:FM01/STRDCLUCON',
      'snb:snboffzisa:LZ',
    ],
    horizonDays: 20,
    scaleBp: 25,
  },
  expectations: { scaleBp: 25, maxAgeHours: 48 },
  risk: {
    refs: ['cboe:VIX'],
    curves: [
      { front: 'cboe:VIX', back: 'cboe:VIX3M' },
      { front: 'cboe:VIX9D', back: 'cboe:VIX' },
    ],
    lookbackDays: 250,
    havens: {
      JPY: 1,
      CHF: 0.7,
      USD: 0.5,
      XAU: 0.6,
      AUD: -0.8,
      NZD: -0.8,
      CAD: -0.4,
      SPX: -1,
      NDX: -1,
      BTC: -0.7,
    },
  },
  geo: {
    refs: ['gpr:GPRD', 'epu:US_DAILY'],
    lookbackDays: 365,
    smoothingDays: 7,
    havens: {
      JPY: 1,
      CHF: 0.8,
      XAU: 1,
      USD: 0.3,
      WTI: 0.6,
      EUR: -0.3,
      AUD: -0.6,
      NZD: -0.5,
      SPX: -0.8,
      NDX: -0.8,
      BTC: -0.4,
    },
  },
  positioning: { lookbackWeeks: 156, extreme: 10 },
  funding: { lookbackDays: 365, smoothingHours: 24, extreme: 10 },
  anticipation: {
    horizonHours: 168,
    maps: [
      {
        pattern: '^cpi (m/m|mom)$',
        ref: 'cleveland-nowcast:CPI',
        scale: 0.1,
        sign: 1,
      },
      {
        pattern: '^core cpi (m/m|mom)$',
        ref: 'cleveland-nowcast:CORE_CPI',
        scale: 0.1,
        sign: 1,
      },
      {
        pattern: '^pce price index (m/m|mom)$',
        ref: 'cleveland-nowcast:PCE',
        scale: 0.1,
        sign: 1,
      },
      {
        pattern: '^core pce price index (m/m|mom)$',
        ref: 'cleveland-nowcast:CORE_PCE',
        scale: 0.1,
        sign: 1,
      },
    ],
  },
  tone: {
    instructions: DEFAULT_TONE_INSTRUCTIONS,
    hawkish: [...DEFAULT_HAWKISH],
    dovish: [...DEFAULT_DOVISH],
    lookbackDays: 60,
    halfLifeDays: 14,
    kindWeights: {
      decision: 1,
      statement: 1,
      minutes: 0.8,
      speech: 0.5,
      press: 0.2,
    },
    useAi: false,
    preferAi: true,
    everySeconds: 300,
    bodiesPerRun: 5,
    aiPerRun: 2,
  },
  validation: {
    enforce: true,
    horizonsMinutes: [60, 240, 1440],
    gateHorizonMinutes: 240,
    sampleEveryMinutes: 60,
    lookbackDays: 365,
    folds: 5,
    minPositiveFolds: 4,
    minIc: 0.02,
    minTStat: 2,
    minSamples: 300,
    everyHours: 6,
  },
  blackout: { minImportance: 3, beforeMinutes: 5, afterMinutes: 10 },
  aliases: {
    US500: { base: 'SPX', quote: 'USD' },
    SPX500: { base: 'SPX', quote: 'USD' },
    US100: { base: 'NDX', quote: 'USD' },
    USTEC: { base: 'NDX', quote: 'USD' },
    NAS100: { base: 'NDX', quote: 'USD' },
    GOLD: { base: 'XAU', quote: 'USD' },
    SILVER: { base: 'XAG', quote: 'USD' },
    OIL_CRUDE: { base: 'WTI', quote: 'USD' },
    USOIL: { base: 'WTI', quote: 'USD' },
    WTI: { base: 'WTI', quote: 'USD' },
  },
};

export const mergeBiasSettings = (
  current: BiasSettings,
  patch: BiasSettingsPatch,
): BiasSettings | string => {
  const merged = storedSchema.safeParse({ ...current, ...patch });
  if (!merged.success) return 'invalid_bias_settings';
  const { validation } = merged.data;
  if (!validation.horizonsMinutes.includes(validation.gateHorizonMinutes)) {
    return 'gate_horizon_not_validated';
  }
  if (validation.minPositiveFolds > validation.folds) {
    return 'more_positive_folds_than_folds';
  }
  return merged.data;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const SECTIONS = Object.entries(fields)
  .filter(([key, schema]) => key === 'weights' || schema instanceof z.ZodObject)
  .map(([key]) => key);

const withDefaults = (
  stored: Record<string, unknown>,
): Record<string, unknown> => {
  const defaults: Record<string, unknown> = DEFAULT_BIAS_SETTINGS;
  const result: Record<string, unknown> = { ...stored };
  for (const key of SECTIONS) {
    const base = defaults[key];
    const saved = stored[key];
    if (isRecord(base) && isRecord(saved)) result[key] = { ...base, ...saved };
  }
  return result;
};

export const readBiasSettings = (stored: unknown): BiasSettings => {
  const values = isRecord(stored) ? withDefaults(stored) : {};
  const merged = mergeBiasSettings(DEFAULT_BIAS_SETTINGS, values);
  return typeof merged === 'string' ? DEFAULT_BIAS_SETTINGS : merged;
};
