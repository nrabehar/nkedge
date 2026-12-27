import { Injectable, type OnModuleInit } from '@nestjs/common';

import { AuthzService, PLATFORM_ID } from '@core/authz';
import { PrismaService } from '@core/database';
import { ConfigService } from '$config/config.service';

export interface Ref {
  type: string;
  id: string;
}

export interface Labelled {
  id: string;
  label: string;
}

interface AuditRow {
  actorType: string;
  actorId: string | null;
  targetType: string | null;
  targetId: string | null;
  details: unknown;
}

interface Catalog {
  find: (ids: string[]) => Promise<Labelled[]>;
  search: (query: string, take: number) => Promise<Labelled[]>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SEARCH_LIMIT = 50;

const uuids = (ids: string[]): string[] => ids.filter((id) => UUID.test(id));
const contains = (query: string) =>
  query ? { contains: query, mode: 'insensitive' as const } : undefined;

const userLabel = (row: {
  id: string;
  displayName: string;
  email: string | null;
}): Labelled => ({
  id: row.id,
  label: row.email ? `${row.displayName} <${row.email}>` : row.displayName,
});

const subjectRef = (details: unknown): Ref | null => {
  if (typeof details !== 'object' || details === null) return null;
  const subject = 'subject' in details ? details.subject : undefined;
  if (typeof subject !== 'string') return null;
  const [key = ''] = subject.split('#');
  const [type, id] = key.split(':');
  return type && id ? { type, id } : null;
};

@Injectable()
export class LabelsService implements OnModuleInit {
  private readonly catalogs: Record<string, Catalog>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
    config: ConfigService,
  ) {
    const userSelect = { id: true, displayName: true, email: true } as const;
    const named = { id: true, name: true } as const;
    const platform = [{ id: PLATFORM_ID, label: config.auth.rpName }];
    this.catalogs = {
      platform: {
        find: (ids) =>
          Promise.resolve(platform.filter((row) => ids.includes(row.id))),
        search: () => Promise.resolve(platform),
      },
      user: {
        find: async (ids) =>
          (
            await prisma.user.findMany({
              where: { id: { in: uuids(ids) } },
              select: userSelect,
            })
          ).map(userLabel),
        search: async (query, take) =>
          (
            await prisma.user.findMany({
              where: query
                ? {
                    OR: [
                      { displayName: contains(query) },
                      { email: contains(query) },
                    ],
                  }
                : {},
              select: userSelect,
              orderBy: { displayName: 'asc' },
              take,
            })
          ).map(userLabel),
      },
      group: {
        find: async (ids) =>
          (
            await prisma.group.findMany({
              where: { id: { in: uuids(ids) } },
              select: named,
            })
          ).map((row) => ({ id: row.id, label: row.name })),
        search: async (query, take) =>
          (
            await prisma.group.findMany({
              where: { name: contains(query) },
              select: named,
              orderBy: { name: 'asc' },
              take,
            })
          ).map((row) => ({ id: row.id, label: row.name })),
      },
      service_account: {
        find: async (ids) =>
          (
            await prisma.serviceAccount.findMany({
              where: { id: { in: uuids(ids) } },
              select: named,
            })
          ).map((row) => ({ id: row.id, label: row.name })),
        search: async (query, take) =>
          (
            await prisma.serviceAccount.findMany({
              where: { name: contains(query) },
              select: named,
              orderBy: { name: 'asc' },
              take,
            })
          ).map((row) => ({ id: row.id, label: row.name })),
      },
      data_source: {
        find: async (ids) =>
          (
            await prisma.dataSource.findMany({
              where: { id: { in: uuids(ids) } },
              select: named,
            })
          ).map((row) => ({ id: row.id, label: row.name })),
        search: async (query, take) =>
          (
            await prisma.dataSource.findMany({
              where: { name: contains(query) },
              select: named,
              orderBy: { name: 'asc' },
              take,
            })
          ).map((row) => ({ id: row.id, label: row.name })),
      },
      instrument: {
        find: async (ids) =>
          (
            await prisma.instrument.findMany({
              where: { id: { in: uuids(ids) } },
              select: { id: true, symbol: true },
            })
          ).map((row) => ({ id: row.id, label: row.symbol })),
        search: async (query, take) =>
          (
            await prisma.instrument.findMany({
              where: query
                ? {
                    OR: [
                      { symbol: contains(query) },
                      { name: contains(query) },
                    ],
                  }
                : {},
              select: { id: true, symbol: true },
              orderBy: { symbol: 'asc' },
              take,
            })
          ).map((row) => ({ id: row.id, label: row.symbol })),
      },
      secret: {
        find: async (ids) =>
          (
            await prisma.secret.findMany({
              where: { name: { in: ids } },
              select: { name: true },
            })
          ).map((row) => ({ id: row.name, label: row.name })),
        search: async (query, take) =>
          (
            await prisma.secret.findMany({
              where: { name: contains(query) },
              select: { name: true },
              orderBy: { name: 'asc' },
              take,
            })
          ).map((row) => ({ id: row.name, label: row.name })),
      },
      library_family: {
        find: async (ids) =>
          (
            await prisma.libraryFamily.findMany({
              where: { id: { in: uuids(ids) } },
              select: named,
            })
          ).map((row) => ({ id: row.id, label: row.name })),
        search: async (query, take) =>
          (
            await prisma.libraryFamily.findMany({
              where: { name: contains(query) },
              select: named,
              orderBy: { name: 'asc' },
              take,
            })
          ).map((row) => ({ id: row.id, label: row.name })),
      },
      library_entry: {
        find: async (ids) =>
          (
            await prisma.libraryEntry.findMany({
              where: { id: { in: uuids(ids) } },
              select: named,
            })
          ).map((row) => ({ id: row.id, label: row.name })),
        search: async (query, take) =>
          (
            await prisma.libraryEntry.findMany({
              where: { name: contains(query) },
              select: named,
              orderBy: { name: 'asc' },
              take,
            })
          ).map((row) => ({ id: row.id, label: row.name })),
      },
    };
  }

  onModuleInit(): void {
    const missing = this.authz
      .modelView()
      .definitions.map((definition) => definition.name)
      .filter((name) => !(name in this.catalogs));
    if (missing.length > 0) {
      throw new Error(`no label catalog for: ${missing.join(', ')}`);
    }
  }

  async labels(refs: Ref[]): Promise<Map<string, string>> {
    const byType = new Map<string, Set<string>>();
    for (const ref of refs) {
      if (ref.id === '*') continue;
      const ids = byType.get(ref.type) ?? new Set<string>();
      ids.add(ref.id);
      byType.set(ref.type, ids);
    }
    const found = await Promise.all(
      [...byType].map(async ([type, ids]) => {
        const catalog = this.catalogs[type];
        const rows = catalog ? await catalog.find([...ids]) : [];
        return rows.map((row) => [`${type}:${row.id}`, row.label] as const);
      }),
    );
    const result = new Map<string, string>(found.flat());
    for (const ref of refs) {
      if (ref.id === '*') result.set(`${ref.type}:*`, '*');
    }
    return result;
  }

  async audit<T extends AuditRow>(rows: T[], withEmail: boolean) {
    const refs = rows.flatMap((row) => [
      ...(row.actorId ? [{ type: row.actorType, id: row.actorId }] : []),
      ...(row.targetType && row.targetId
        ? [{ type: row.targetType, id: row.targetId }]
        : []),
      ...[subjectRef(row.details)].filter((ref) => ref !== null),
    ]);
    const labels = await this.labels(refs);
    if (!withEmail) {
      const names = await this.names(
        refs
          .filter((ref) => ref.type === 'user')
          .map((ref) => ({ id: ref.id, label: '' })),
      );
      for (const [id, name] of names) labels.set(`user:${id}`, name);
    }
    const subjectLabel = (row: T): string | null => {
      const ref = subjectRef(row.details);
      return ref ? (labels.get(`${ref.type}:${ref.id}`) ?? null) : null;
    };
    return rows.map((row) => ({
      ...row,
      subjectLabel: subjectLabel(row),
      actorLabel: row.actorId
        ? (labels.get(`${row.actorType}:${row.actorId}`) ?? null)
        : null,
      targetLabel:
        row.targetType && row.targetId
          ? (labels.get(`${row.targetType}:${row.targetId}`) ?? null)
          : null,
    }));
  }

  async names(rows: Labelled[]): Promise<Map<string, string>> {
    const found = await this.prisma.user.findMany({
      where: { id: { in: uuids(rows.map((row) => row.id)) } },
      select: { id: true, displayName: true },
    });
    return new Map(found.map((row) => [row.id, row.displayName]));
  }

  async search(type: string, query: string): Promise<Labelled[]> {
    const catalog = this.catalogs[type];
    if (!catalog) return [];
    return catalog.search(query.trim(), SEARCH_LIMIT);
  }
}
