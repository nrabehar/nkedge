import { describe, expect, it } from 'vitest';

import { trialReview } from './signal-views';

describe('trialReview', () => {
  it('counts the results since the last review', () => {
    expect(trialReview('trial', 0, 30)).toEqual({ done: 0, needed: 30 });
    expect(trialReview('trial', 37, 30)).toEqual({ done: 7, needed: 30 });
  });

  it('says nothing for a market that is not on trial', () => {
    expect(trialReview('live', 12, 30)).toBeNull();
  });
});
