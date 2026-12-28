import { z } from 'zod';

const fields = {
  maxDocumentKilobytes: z.int().min(16).max(4000),
  maxAccountMegabytes: z.int().min(1).max(500),
  maxDocuments: z.int().min(1).max(500),
  keptVersions: z.int().min(0).max(200),
  versionEveryMinutes: z.int().min(0).max(1440),
  saveDelaySeconds: z.number().min(0.5).max(60),
  refreshSeconds: z.int().min(5).max(3600),
};

const storedSchema = z.object(fields);

export type WorkspaceSettings = z.infer<typeof storedSchema>;

export const workspaceSettingsPatchSchema = z.strictObject(fields).partial();

export type WorkspaceSettingsPatch = z.infer<
  typeof workspaceSettingsPatchSchema
>;

export const DEFAULT_WORKSPACE_SETTINGS: WorkspaceSettings = {
  maxDocumentKilobytes: 1024,
  maxAccountMegabytes: 20,
  maxDocuments: 100,
  keptVersions: 30,
  versionEveryMinutes: 10,
  saveDelaySeconds: 1.5,
  refreshSeconds: 30,
};

export const mergeWorkspaceSettings = (
  current: WorkspaceSettings,
  patch: WorkspaceSettingsPatch,
): WorkspaceSettings | string => {
  const merged = storedSchema.safeParse({ ...current, ...patch });
  if (!merged.success) return 'invalid_workspace_settings';
  const { maxDocumentKilobytes, maxAccountMegabytes } = merged.data;
  if (maxDocumentKilobytes > maxAccountMegabytes * 1024) {
    return 'document_above_account';
  }
  return merged.data;
};

export const readWorkspaceSettings = (stored: unknown): WorkspaceSettings => {
  const values = typeof stored === 'object' && stored !== null ? stored : {};
  const merged = mergeWorkspaceSettings(DEFAULT_WORKSPACE_SETTINGS, values);
  return typeof merged === 'string' ? DEFAULT_WORKSPACE_SETTINGS : merged;
};
