import type { OperationsSettings } from './operations-settings';

export const SERVICES = [
  'api',
  'collector',
  'signals',
  'fundamentals',
  'backup',
] as const;

export type ServiceState = 'running' | 'silent' | 'absent';

export interface ServiceView {
  name: string;
  state: ServiceState;
  startedAt: Date | null;
  seenAt: Date | null;
  memoryBytes: number | null;
}

export interface BackupView {
  id: number;
  state: string;
  origin: string;
  bytes: number | null;
  withMarketHistory: boolean;
  problem: string | null;
  requestedAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
  available: boolean;
}

export interface StorageUse {
  diskBytes: number;
  diskFreeBytes: number;
  databaseBytes: number;
  memoryStoreBytes: number | null;
}

export type ProblemCode =
  | 'service_silent'
  | 'disk_low'
  | 'backup_failed'
  | 'backup_late'
  | 'backup_absent';

export interface Problem {
  code: ProblemCode;
  subject: string | null;
}

export interface OperationsView {
  services: ServiceView[];
  storage: StorageUse;
  backups: BackupView[];
  nextBackupAt: Date | null;
  problems: Problem[];
  settings: OperationsSettings;
}
