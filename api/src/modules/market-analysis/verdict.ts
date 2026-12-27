import {
  fundamentalPolicySchema,
  judgeSignal,
  type FundamentalVerdict,
} from '#/signal-engine';
import type { AnalysisSettings } from './analysis-settings';
import type { AnalysisView, Verdict } from './analysis.types';

type Reading = Parameters<typeof judgeSignal>[1];

export interface Decision {
  verdict: Verdict;
  strong: boolean;
  reason: AnalysisView['reason'];
  economy: FundamentalVerdict | null;
}

export const decide = (
  score: number,
  bias: Reading,
  settings: Pick<AnalysisSettings, 'leanAt' | 'strongAt' | 'minBias'>,
): Decision => {
  const economy = judgeSignal(
    score >= 0 ? 'long' : 'short',
    bias,
    fundamentalPolicySchema.parse({
      mode: 'filter',
      minBias: settings.minBias,
    }),
  );
  const leaning = Math.abs(score) >= settings.leanAt;
  if (economy?.reason === 'blackout')
    return { verdict: 'wait', strong: false, reason: 'news', economy };
  if (!leaning)
    return { verdict: 'neutral', strong: false, reason: null, economy };
  if (economy?.reason === 'against_bias')
    return {
      verdict: 'neutral',
      strong: false,
      reason: 'economy_against',
      economy,
    };
  return {
    verdict: score > 0 ? 'up' : 'down',
    strong: Math.abs(score) >= settings.strongAt,
    reason: null,
    economy,
  };
};
