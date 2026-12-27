import { describe, expect, it } from 'vitest';

import { DEFAULT_WORKSPACE_SETTINGS as settings } from './workspace-settings';
import { limitProblem, shouldKeepVersion, sizeOf } from './workspace.logic';

const now = new Date('2026-12-27T12:00:00Z');
const device = 'Chrome on Linux';
const replaced = (minutesAgo: number | null) => ({
  device,
  lastKeptAt:
    minutesAgo === null ? null : new Date(now.getTime() - minutesAgo * 60_000),
});

describe('limitProblem', () => {
  it('counts bytes, not characters', () => {
    expect(sizeOf('é')).toBe(4);
  });

  it('names the limit that is reached', () => {
    const empty = { documents: 0, bytes: 0 };
    expect(limitProblem(100, empty, settings)).toBeUndefined();
    expect(limitProblem(1024 * 1024 + 1, empty, settings)).toBe(
      'workspace_document_too_large',
    );
    expect(limitProblem(1, { documents: 100, bytes: 0 }, settings)).toBe(
      'workspace_too_many_documents',
    );
    expect(
      limitProblem(1, { documents: 1, bytes: 20 * 1024 * 1024 }, settings),
    ).toBe('workspace_full');
  });
});

describe('shouldKeepVersion', () => {
  it('keeps the first replaced value and one per period after it', () => {
    expect(shouldKeepVersion(replaced(null), device, settings, now)).toBe(true);
    expect(shouldKeepVersion(replaced(2), device, settings, now)).toBe(false);
    expect(shouldKeepVersion(replaced(11), device, settings, now)).toBe(true);
  });

  it('always keeps what another device wrote', () => {
    expect(shouldKeepVersion(replaced(1), 'Safari', settings, now)).toBe(true);
  });

  it('keeps nothing when history is off', () => {
    const off = { ...settings, keptVersions: 0 };
    expect(shouldKeepVersion(replaced(null), 'Safari', off, now)).toBe(false);
  });
});
