import { describe, expect, it } from 'vitest';

import {
  agreementOf,
  combineScores,
  median,
  scoreDistance,
} from './ai-combine';
import { DEFAULT_AI_SETTINGS, purposeSettings } from './ai-settings';
import { strategyOf, voterCount } from './ai-strategy';

describe('combining answers', () => {
  it('takes the middle value', () => {
    expect(median([0.7, 0.5, 0.6])).toBe(0.6);
    expect(median([0.2, 0.4])).toBeCloseTo(0.3);
    expect(median([])).toBe(0);
  });

  it('keeps confidence when models agree and cuts it when they do not', () => {
    const agree = combineScores([
      { score: 0.6, confidence: 0.8 },
      { score: 0.5, confidence: 0.8 },
      { score: 0.7, confidence: 0.8 },
    ]);
    expect(agree.score).toBe(0.6);
    expect(agree.confidence).toBeGreaterThan(0.7);
    const split = combineScores([
      { score: 0.9, confidence: 0.8 },
      { score: -0.9, confidence: 0.8 },
      { score: 0.1, confidence: 0.8 },
    ]);
    expect(split.confidence).toBeLessThan(0.5);
  });

  it('turns score gaps into an agreement between 0 and 1', () => {
    expect(
      scoreDistance({ score: 1, confidence: 1 }, { score: -1, confidence: 1 }),
    ).toBe(1);
    expect(agreementOf([0, 0])).toBe(1);
    expect(agreementOf([])).toBe(1);
  });
});

describe('strategies', () => {
  const strategyFor = (purpose: string) =>
    strategyOf(purposeSettings(DEFAULT_AI_SETTINGS, purpose));

  it('asks several models for the central bank tone and one elsewhere', () => {
    expect(strategyFor('central_bank_tone')).toEqual({
      mode: 'consensus',
      voters: 3,
    });
    expect(strategyFor('anything_else')).toEqual({ mode: 'fastest' });
  });

  it('drops to fewer voters when quota runs low but never below one', () => {
    expect(voterCount(3, [1, 0.9, 0.8], 25)).toBe(3);
    expect(voterCount(3, [1, 0.1], 25)).toBe(1);
    expect(voterCount(3, [], 25)).toBe(1);
  });
});
