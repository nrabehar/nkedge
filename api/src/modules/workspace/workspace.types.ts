import type { WorkspaceSettings } from './workspace-settings';

export interface DocumentSummary {
  key: string;
  revision: number;
  bytes: number;
  device: string | null;
  updatedAt: Date;
}

export interface DocumentView extends DocumentSummary {
  value: unknown;
}

export interface WorkspaceView {
  documents: DocumentSummary[];
  sync: Pick<WorkspaceSettings, 'saveDelaySeconds' | 'refreshSeconds'>;
}

export interface VersionSummary {
  revision: number;
  bytes: number;
  device: string | null;
  savedAt: Date;
}

export type SaveResult =
  | { outcome: 'saved'; document: DocumentSummary }
  | { outcome: 'conflict'; document: DocumentView | null };
