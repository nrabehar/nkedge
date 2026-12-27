import { describe, expect, it } from 'vitest';

import {
  DEFAULT_WORKSPACE_SETTINGS,
  mergeWorkspaceSettings,
  readWorkspaceSettings,
} from './workspace-settings';

describe('workspace settings', () => {
  it('falls back to defaults for missing or broken values', () => {
    expect(readWorkspaceSettings(null)).toEqual(DEFAULT_WORKSPACE_SETTINGS);
    expect(readWorkspaceSettings({ refreshSeconds: 0 })).toEqual(
      DEFAULT_WORKSPACE_SETTINGS,
    );
    expect(readWorkspaceSettings({ keptVersions: 5 }).keptVersions).toBe(5);
  });

  it('refuses a document larger than the whole account', () => {
    expect(
      mergeWorkspaceSettings(DEFAULT_WORKSPACE_SETTINGS, {
        maxDocumentKilobytes: 3000,
        maxAccountMegabytes: 2,
      }),
    ).toBe('document_above_account');
  });
});
