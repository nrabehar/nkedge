import type { OperationsSettings } from './operations-settings';
import {
  SERVICES,
  type BackupView,
  type Problem,
  type ServiceView,
  type StorageUse,
} from './operations.types';

const SECOND = 1000;
const HOUR = 3_600_000;
const LATE_FACTOR = 1.5;

export interface Beat {
  name: string;
  startedAt: Date;
  seenAt: Date;
  memoryBytes: bigint | null;
}

export const servicesOf = (
  beats: readonly Beat[],
  silentAfterSeconds: number,
  now: Date,
): ServiceView[] => {
  const names = new Set([...SERVICES, ...beats.map((beat) => beat.name)]);
  return [...names].map((name) => {
    const beat = beats.find((item) => item.name === name);
    if (!beat) {
      return {
        name,
        state: 'absent',
        startedAt: null,
        seenAt: null,
        memoryBytes: null,
      };
    }
    const silent =
      now.getTime() - beat.seenAt.getTime() > silentAfterSeconds * SECOND;
    return {
      name,
      state: silent ? 'silent' : 'running',
      startedAt: beat.startedAt,
      seenAt: beat.seenAt,
      memoryBytes: beat.memoryBytes === null ? null : Number(beat.memoryBytes),
    };
  });
};

export const lastGoodBackup = (
  backups: readonly BackupView[],
): BackupView | undefined => backups.find((backup) => backup.state === 'done');

export const nextBackupAt = (
  backups: readonly BackupView[],
  settings: OperationsSettings,
  now: Date,
): Date | null => {
  if (!settings.backupsEnabled) return null;
  const last = lastGoodBackup(backups);
  const from = last?.startedAt ?? last?.requestedAt;
  if (!from) return now;
  const next = from.getTime() + settings.backupEveryHours * HOUR;
  return new Date(Math.max(next, now.getTime()));
};

const backupProblem = (
  services: readonly ServiceView[],
  backups: readonly BackupView[],
  settings: OperationsSettings,
  now: Date,
): Problem | undefined => {
  if (!settings.backupsEnabled) return undefined;
  const absent = services.some(
    (service) => service.name === 'backup' && service.state === 'absent',
  );
  if (absent) return { code: 'backup_absent', subject: null };
  const finished = backups.find((backup) => backup.finishedAt !== null);
  if (finished?.state === 'failed') {
    return { code: 'backup_failed', subject: finished.problem };
  }
  const last = lastGoodBackup(backups)?.finishedAt;
  const limit = settings.backupEveryHours * HOUR * LATE_FACTOR;
  return last && now.getTime() - last.getTime() > limit
    ? { code: 'backup_late', subject: null }
    : undefined;
};

export const problemsOf = (
  {
    services,
    storage,
    backups,
  }: { services: ServiceView[]; storage: StorageUse; backups: BackupView[] },
  settings: OperationsSettings,
  now: Date,
): Problem[] => {
  const silent = services
    .filter(
      (service) =>
        service.state === 'silent' ||
        (service.state === 'absent' && service.name !== 'backup'),
    )
    .map((service): Problem => ({
      code: 'service_silent',
      subject: service.name,
    }));
  const used = 1 - storage.diskFreeBytes / storage.diskBytes;
  const disk: Problem[] =
    used * 100 >= settings.diskWarningPercent
      ? [{ code: 'disk_low', subject: null }]
      : [];
  const backup = backupProblem(services, backups, settings, now);
  return [...silent, ...disk, ...(backup ? [backup] : [])];
};
