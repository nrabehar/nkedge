import type { AnalysisView } from '#/market-analysis';
import type { Lean, MarketAdvice } from './snapshot.types';

const FLAT = 0.15;
const FAINT = 0.08;

const leanOf = (value: number, floor: number): Lean =>
  value >= floor ? 'up' : value <= -floor ? 'down' : 'flat';

export const balanceOf = (leans: readonly Lean[]): Lean => {
  const total = leans.reduce(
    (sum, lean) => sum + (lean === 'up' ? 1 : lean === 'down' ? -1 : 0),
    0,
  );
  return total > 0 ? 'up' : total < 0 ? 'down' : 'flat';
};

export const adviceOf = (analysis: AnalysisView): MarketAdvice => ({
  verdict: analysis.verdict,
  strong: analysis.strong,
  proven: analysis.proven,
  reason: analysis.reason,
  score: analysis.score,
  support: analysis.support,
  resistance: analysis.resistance,
  frames: analysis.frames.map(({ resolution, score }) => ({
    resolution,
    lean: leanOf(score, FLAT),
  })),
  economy:
    analysis.economy && analysis.economy.factors.length > 0
      ? {
          lean: balanceOf(
            analysis.economy.factors.map(({ value }) => leanOf(value, FAINT)),
          ),
          proven: analysis.economy.proven,
        }
      : null,
});
