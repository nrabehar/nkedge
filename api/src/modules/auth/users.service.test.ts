import { describe, expect, it } from 'vitest';

import { parseSettings } from '@core/auth/auth-settings';
import { cleanDisplayName, signupDecision } from './users.service';

const settings = (signup: 'open' | 'invitation' | 'closed') =>
  parseSettings({ signup });

describe('signupDecision', () => {
  it('always lets an invitation through', () => {
    expect(
      signupDecision(settings('closed'), {
        hasInvitation: true,
        providerAllowsSignup: false,
      }),
    ).toBe('allowed');
  });

  it('opens signup only when both the policy and the provider allow it', () => {
    expect(
      signupDecision(settings('open'), {
        hasInvitation: false,
        providerAllowsSignup: true,
      }),
    ).toBe('allowed');
    expect(
      signupDecision(settings('open'), {
        hasInvitation: false,
        providerAllowsSignup: false,
      }),
    ).toBe('closed');
    expect(
      signupDecision(settings('invitation'), {
        hasInvitation: false,
        providerAllowsSignup: true,
      }),
    ).toBe('closed');
  });
});

describe('cleanDisplayName', () => {
  it('trims, collapses spaces and falls back', () => {
    expect(cleanDisplayName('  Ana   Rabe ', 'x')).toBe('Ana Rabe');
    expect(cleanDisplayName('   ', 'Member')).toBe('Member');
    expect(cleanDisplayName(null, 'Member')).toBe('Member');
  });
});

describe('parseSettings', () => {
  it('drops invalid stored values and keeps valid ones', () => {
    const value = parseSettings({
      signup: 'open',
      browserIdleHours: -3,
      unknown: 1,
    });
    expect(value.signup).toBe('open');
    expect(value.browserIdleHours).toBe(72);
  });
});
