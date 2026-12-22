import { Injectable } from '@nestjs/common';

import { badRequest, conflict, notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database/prisma.service';
import { Prisma } from '$prisma/client';
import { duplicates, sourceProblem } from './library.logic';
import {
  kindSchema,
  type CreateEntry,
  type ImportEntries,
  type ListQuery,
  type UpdateEntry,
} from './library.schemas';
import type { ImportResult, LibraryEntryView } from './library.types';

const UNIQUE_VIOLATION = 'P2002';
const NOT_FOUND = 'P2025';

const isPrismaError = (error: unknown, code: string): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

const asSeed = (value: unknown): LibraryEntryView['seed'] => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  const entries = Object.entries(value).flatMap(([key, item]) => {
    if (typeof item !== 'object' || item === null) return [];
    const bars: unknown = Reflect.get(item, 'bars');
    const price: unknown = Reflect.get(item, 'price');
    return typeof bars === 'number' && typeof price === 'number'
      ? [[key, { bars, price }] as const]
      : [];
  });
  return entries.length === 0 ? null : Object.fromEntries(entries);
};

const view = (row: {
  id: string;
  kind: string;
  slug: string;
  category: string;
  name: string;
  source: string;
  icon: string | null;
  seed: unknown;
  sortOrder: number;
  enabled: boolean;
  revision: number;
  updatedAt: Date;
}): LibraryEntryView => ({
  id: row.id,
  kind: row.kind,
  slug: row.slug,
  category: row.category,
  name: row.name,
  source: row.source,
  icon: row.icon,
  seed: asSeed(row.seed),
  sortOrder: row.sortOrder,
  enabled: row.enabled,
  revision: row.revision,
  updatedAt: row.updatedAt,
});

const data = (entry: CreateEntry) => ({
  kind: entry.kind,
  slug: entry.slug,
  category: entry.category,
  name: entry.name,
  source: entry.source,
  icon: entry.icon,
  seed: entry.seed ?? Prisma.JsonNull,
  sortOrder: entry.sortOrder,
  enabled: entry.enabled,
});

@Injectable()
export class LibraryService {
  constructor(private readonly prisma: PrismaService) {}

  async published(query: ListQuery): Promise<LibraryEntryView[]> {
    const rows = await this.prisma.libraryEntry.findMany({
      where: { enabled: true, ...(query.kind ? { kind: query.kind } : {}) },
      orderBy: [
        { kind: 'asc' },
        { category: 'asc' },
        { sortOrder: 'asc' },
        { name: 'asc' },
      ],
    });
    return rows.map(view);
  }

  async all(query: ListQuery): Promise<LibraryEntryView[]> {
    const rows = await this.prisma.libraryEntry.findMany({
      where: query.kind ? { kind: query.kind } : {},
      orderBy: [
        { kind: 'asc' },
        { category: 'asc' },
        { sortOrder: 'asc' },
        { name: 'asc' },
      ],
    });
    return rows.map(view);
  }

  async create(input: CreateEntry): Promise<LibraryEntryView> {
    this.check(input);
    try {
      const row = await this.prisma.libraryEntry.create({ data: data(input) });
      return view(row);
    } catch (error) {
      if (isPrismaError(error, UNIQUE_VIOLATION)) {
        throw conflict(
          'entry_exists',
          `${input.kind} '${input.slug}' already exists`,
        );
      }
      throw error;
    }
  }

  async update(id: string, input: UpdateEntry): Promise<LibraryEntryView> {
    const current = await this.prisma.libraryEntry.findUnique({
      where: { id },
    });
    if (!current) throw notFound('entry_not_found');
    if (input.source !== undefined) {
      const problem = sourceProblem({
        kind: kindSchema.parse(current.kind),
        slug: current.slug,
        category: current.category,
        name: current.name,
        source: input.source,
        icon: null,
        seed: null,
        sortOrder: 0,
        enabled: true,
      });
      if (problem) throw badRequest('invalid_source', problem);
    }
    const { seed, ...rest } = input;
    const row = await this.prisma.libraryEntry.update({
      where: { id },
      data: {
        ...rest,
        ...(seed === undefined ? {} : { seed: seed ?? Prisma.JsonNull }),
        ...(input.source === undefined ? {} : { revision: { increment: 1 } }),
      },
    });
    return view(row);
  }

  async remove(id: string): Promise<void> {
    try {
      await this.prisma.libraryEntry.delete({ where: { id } });
    } catch (error) {
      if (isPrismaError(error, NOT_FOUND)) throw notFound('entry_not_found');
      throw error;
    }
  }

  async import(input: ImportEntries): Promise<ImportResult> {
    const repeated = duplicates(input.entries);
    if (repeated.length > 0) {
      throw badRequest('duplicate_entries', `repeated: ${repeated.join(', ')}`);
    }
    for (const entry of input.entries) this.check(entry);
    const existing = await this.prisma.libraryEntry.findMany({
      select: { kind: true, slug: true },
    });
    const known = new Set(existing.map((item) => `${item.kind}:${item.slug}`));
    await this.prisma.$transaction(
      input.entries.map((entry) =>
        this.prisma.libraryEntry.upsert({
          where: { kind_slug: { kind: entry.kind, slug: entry.slug } },
          create: data(entry),
          update: { ...data(entry), revision: { increment: 1 } },
        }),
      ),
    );
    const updated = input.entries.filter((entry) =>
      known.has(`${entry.kind}:${entry.slug}`),
    ).length;
    return { created: input.entries.length - updated, updated };
  }

  private check(entry: CreateEntry): void {
    const problem = sourceProblem(entry);
    if (problem) throw badRequest('invalid_source', problem);
  }
}
