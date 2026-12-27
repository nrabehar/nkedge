import type { WorkspaceSettings } from './workspace-settings';

const MINUTE = 60_000;
const KILOBYTE = 1024;

export interface Usage {
  documents: number;
  bytes: number;
}

export const sizeOf = (value: unknown): number =>
  Buffer.byteLength(JSON.stringify(value));

export const limitProblem = (
  bytes: number,
  others: Usage,
  settings: WorkspaceSettings,
): string | undefined => {
  if (bytes > settings.maxDocumentKilobytes * KILOBYTE) {
    return 'workspace_document_too_large';
  }
  if (others.documents + 1 > settings.maxDocuments) {
    return 'workspace_too_many_documents';
  }
  if (
    others.bytes + bytes >
    settings.maxAccountMegabytes * KILOBYTE * KILOBYTE
  ) {
    return 'workspace_full';
  }
  return undefined;
};

export const shouldKeepVersion = (
  replaced: { device: string | null; lastKeptAt: Date | null },
  device: string | null,
  settings: WorkspaceSettings,
  now: Date,
): boolean => {
  if (settings.keptVersions === 0) return false;
  if (!replaced.lastKeptAt || replaced.device !== device) return true;
  return (
    now.getTime() - replaced.lastKeptAt.getTime() >=
    settings.versionEveryMinutes * MINUTE
  );
};
