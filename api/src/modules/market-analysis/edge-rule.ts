import { z } from 'zod';

import type { Factor, PairFactorValues } from '#/macro-bias';
import type { FrameReading } from './frame-reading';
import { clamp } from './indicators';

export const STYLES = [
  'trend',
  'breakout',
  'pullback',
  'reversal',
  'balanced',
] as const;
export type Style = (typeof STYLES)[number];

export const ECONOMY_GROUPS = [
  'news',
  'rates',
  'mood',
  'crowd',
  'banks',
  'everything',
] as const;
export type EconomyGroup = (typeof ECONOMY_GROUPS)[number];

const GROUPS: Record<EconomyGroup, readonly Factor[]> = {
  news: ['surprise', 'anticipation'],
  rates: ['rates', 'expectations'],
  mood: ['risk', 'geo'],
  crowd: ['positioning', 'funding'],
  banks: ['tone'],
  everything: [
    'surprise',
    'anticipation',
    'rates',
    'expectations',
    'risk',
    'geo',
    'positioning',
    'funding',
    'tone',
  ],
};

export const edgeRuleSchema = z.object({
  style: z.enum(STYLES).nullable(),
  economy: z.enum(ECONOMY_GROUPS).nullable(),
  horizonBars: z.number(),
  threshold: z.number(),
  economyFloor: z.number(),
});
export type EdgeRule = z.infer<typeof edgeRuleSchema>;

type Reading = Pick<
  FrameReading,
  'trend' | 'momentum' | 'structure' | 'stretch' | 'score'
>;

const mean = (values: readonly number[]): number =>
  values.length === 0
    ? 0
    : values.reduce((sum, value) => sum + value, 0) / values.length;

export const styleScore = (
  style: Style,
  frames: readonly Reading[],
): number => {
  const half = Math.ceil(frames.length / 2);
  const short = frames.slice(0, half);
  const long = frames.length > 1 ? frames.slice(half) : frames;
  if (style === 'trend')
    return mean(frames.map((item) => (item.trend + item.structure) / 2));
  if (style === 'breakout')
    return mean(short.map((item) => (item.structure + item.momentum) / 2));
  if (style === 'reversal')
    return mean(short.map((item) => (item.stretch * 2 - item.momentum) / 3));
  if (style === 'balanced') return mean(frames.map((item) => item.score));
  const direction = mean(long.map((item) => item.trend));
  const dip = -Math.sign(direction) * mean(short.map((item) => item.momentum));
  return direction * Math.max(0, dip);
};

export const economyScore = (
  group: EconomyGroup,
  factors: PairFactorValues,
): number =>
  clamp(GROUPS[group].reduce((sum, factor) => sum + (factors[factor] ?? 0), 0));

export const joinScores = (
  rule: Pick<EdgeRule, 'style' | 'economy' | 'economyFloor'>,
  technical: number,
  economy: number,
): number => {
  if (rule.style === null) return economy;
  if (rule.economy === null) return technical;
  return Math.abs(economy) >= rule.economyFloor &&
    economy !== 0 &&
    Math.sign(economy) === Math.sign(technical)
    ? technical
    : 0;
};

export const ruleScore = (
  rule: EdgeRule,
  frames: readonly Reading[],
  factors: PairFactorValues,
): number =>
  joinScores(
    rule,
    rule.style ? styleScore(rule.style, frames) : 0,
    rule.economy ? economyScore(rule.economy, factors) : 0,
  );
