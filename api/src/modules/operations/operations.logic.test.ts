import { describe, expect, it } from 'vitest';

import {
  DEFAULT_OPERATIONS_SETTINGS as settings,
  readOperationsSettings,
} from './operations-settings';
import { nextBackupAt, problemsOf, servicesOf } from './operations.logic';
import type { BackupView } from './operations.types';

const now = new Date('2026-12-27T12:00:00Z');
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

const beat = (name: string, minutes = 0) => ({
  name,
  startedAt: ago(600),
  seenAt: ago(minutes),
  memoryBytes: 1000n,
});

const backup = (state: string, minutes: number): BackupView => ({
  id: minutes,
  state,
  origin: 'schedule',
  bytes: 10,
  withMarketHistory: true,
  problem: state === 'failed' ? 'disk_full' : null,
  requestedAt: ago(minutes),
  startedAt: ago(minutes),
  finishedAt: ago(minutes),
  available: true,
});

const all = ['api', 'collector', 'signals', 'fundamentals', 'backup'];
const roomy = {
  diskBytes: 100,
  diskFreeBytes: 60,
  databaseBytes: 5,
  memoryStoreBytes: 1,
};
const services = (beats: ReturnType<typeof beat>[]) =>
  servicesOf(beats, settings.silentAfterSeconds, now);
const healthy = services(all.map((name) => beat(name)));

describe('services', () => {
  it('tells a running service from a silent and a missing one', () => {
    const states = Object.fromEntries(
      services([beat('api'), beat('signals', 5)]).map((service) => [
        service.name,
        service.state,
      ]),
    );
    expect(states).toMatchObject({
      api: 'running',
      signals: 'silent',
      collector: 'absent',
    });
  });
});

describe('problems', () => {
  const problems = (
    state: Partial<Parameters<typeof problemsOf>[0]>,
    override = {},
  ) =>
    problemsOf(
      {
        services: healthy,
        storage: roomy,
        backups: [backup('done', 60)],
        ...state,
      },
      { ...settings, ...override },
      now,
    ).map((problem) => problem.code);

  it('says nothing when all is well', () => {
    expect(problems({})).toEqual([]);
  });

  it('warns about a silent service and a full disk', () => {
    expect(
      problems({
        services: services([
          ...all.slice(1).map((name) => beat(name)),
          beat('api', 5),
        ]),
        storage: { ...roomy, diskFreeBytes: 10 },
      }),
    ).toEqual(['service_silent', 'disk_low']);
  });

  it('follows the backups', () => {
    expect(
      problems({ backups: [backup('failed', 10), backup('done', 60)] }),
    ).toEqual(['backup_failed']);
    expect(problems({ backups: [backup('done', 60 * 40)] })).toEqual([
      'backup_late',
    ]);
    const withoutBackup = services(all.slice(0, 4).map((name) => beat(name)));
    expect(problems({ services: withoutBackup })).toEqual(['backup_absent']);
    expect(
      problems({ services: withoutBackup }, { backupsEnabled: false }),
    ).toEqual([]);
  });
});

describe('next backup', () => {
  it('counts from the last good one', () => {
    expect(nextBackupAt([], settings, now)).toEqual(now);
    expect(nextBackupAt([backup('done', 60)], settings, now)).toEqual(
      new Date(now.getTime() + 23 * 3_600_000),
    );
    expect(
      nextBackupAt([], { ...settings, backupsEnabled: false }, now),
    ).toBeNull();
  });
});

describe('settings', () => {
  it('ignores broken stored values', () => {
    expect(readOperationsSettings({ backupsKept: 0 })).toEqual(settings);
    expect(readOperationsSettings({ backupsKept: 3 }).backupsKept).toBe(3);
  });
});
