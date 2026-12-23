import { Injectable } from '@nestjs/common';

import {
  badRequest,
  conflict,
  forbidden,
  notFound,
} from '@common/errors/api.errors';
import type { Principal } from '@core/auth/principal';
import { AuthzService } from '@core/authz/authz.service';
import { PrismaService } from '@core/database/prisma.service';
import { Prisma } from '$prisma/client';
import { duplicates, humanize, sourceProblem } from './library.logic';
import {
  type CreateEntry,
  type ImportEntries,
  type ListQuery,
  type UpdateEntry,
} from './library.schemas';
import { categoryView, entryView, familyView } from './library.views';
import type {
  ImportResult,
  LibraryCatalogView,
  LibraryEntryView,
} from './library.types';

const UNIQUE_VIOLATION = 'P2002';
const NOT_FOUND = 'P2025';

const isPrismaError = (error: unknown, code: string): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

const entryInclude = {
  family: { select: { slug: true } },
  category: { select: { slug: true } },
} as const;

const entryOrder = [
  { family: { name: 'asc' } },
  { category: { name: 'asc' } },
  { name: 'asc' },
] satisfies Prisma.LibraryEntryOrderByWithRelationInput[];

const entryData = (
  entry: CreateEntry,
  familyId: string,
  categoryId: string,
) => ({
  familyId,
  categoryId,
  slug: entry.slug,
  name: entry.name,
  source: entry.source,
  icon: entry.icon,
  seed: entry.seed ?? Prisma.JsonNull,
  enabled: entry.enabled,
});

interface Placement {
  familyId: string;
  categoryId: string;
}

@Injectable()
export class LibraryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthzService,
  ) {}

  private families(principal: Principal, ids: string[], permission: string) {
    return this.authz.filter(
      principal,
      'library_family',
      [...new Set(ids)],
      permission,
    );
  }

  async catalog(principal: Principal): Promise<LibraryCatalogView> {
    const [families, categories, entries] = await Promise.all([
      this.prisma.libraryFamily.findMany({
        include: { _count: { select: { categories: true, entries: true } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.libraryCategory.findMany({
        include: {
          family: { select: { slug: true } },
          _count: { select: { entries: true } },
        },
        orderBy: [{ family: { name: 'asc' } }, { name: 'asc' }],
      }),
      this.prisma.libraryEntry.findMany({
        where: { enabled: true },
        include: entryInclude,
        orderBy: entryOrder,
      }),
    ]);
    const visible = await this.families(
      principal,
      families.map((row) => row.id),
      'view',
    );
    return {
      families: families.filter((row) => visible.has(row.id)).map(familyView),
      categories: categories
        .filter((row) => visible.has(row.familyId))
        .map(categoryView),
      entries: entries
        .filter((row) => visible.has(row.familyId))
        .map(entryView),
    };
  }

  async all(
    query: ListQuery,
    principal: Principal,
  ): Promise<LibraryEntryView[]> {
    const rows = await this.prisma.libraryEntry.findMany({
      where: query.family ? { family: { slug: query.family } } : {},
      include: entryInclude,
      orderBy: entryOrder,
    });
    const editable = await this.families(
      principal,
      rows.map((row) => row.familyId),
      'edit',
    );
    return rows.filter((row) => editable.has(row.familyId)).map(entryView);
  }

  async create(
    input: CreateEntry,
    principal: Principal,
  ): Promise<LibraryEntryView> {
    const family = await this.family(input.family);
    await this.authz.require(principal, 'library_family', family.id, 'edit');
    this.check(input.source, family.scriptKind);
    const placement = await this.placement(family.id, input.category, false);
    try {
      const row = await this.prisma.libraryEntry.create({
        data: entryData(input, placement.familyId, placement.categoryId),
        include: entryInclude,
      });
      return entryView(row);
    } catch (error) {
      if (isPrismaError(error, UNIQUE_VIOLATION)) {
        throw conflict(
          'entry_exists',
          `${input.family} '${input.slug}' already exists`,
        );
      }
      throw error;
    }
  }

  async update(id: string, input: UpdateEntry): Promise<LibraryEntryView> {
    const current = await this.prisma.libraryEntry.findUnique({
      where: { id },
      include: { family: { select: { id: true, scriptKind: true } } },
    });
    if (!current) throw notFound('entry_not_found');
    if (input.source !== undefined) {
      this.check(input.source, current.family.scriptKind);
    }
    const { seed, category, ...rest } = input;
    const moved =
      category === undefined
        ? undefined
        : await this.placement(current.family.id, category, false);
    const row = await this.prisma.libraryEntry.update({
      where: { id },
      data: {
        ...rest,
        ...(moved ? { categoryId: moved.categoryId } : {}),
        ...(seed === undefined ? {} : { seed: seed ?? Prisma.JsonNull }),
      },
      include: entryInclude,
    });
    return entryView(row);
  }

  async remove(id: string): Promise<void> {
    try {
      await this.prisma.libraryEntry.delete({ where: { id } });
    } catch (error) {
      if (isPrismaError(error, NOT_FOUND)) throw notFound('entry_not_found');
      throw error;
    }
  }

  async import(
    input: ImportEntries,
    principal: Principal,
  ): Promise<ImportResult> {
    const repeated = duplicates(input.entries);
    if (repeated.length > 0) {
      throw badRequest('duplicate_entries', `repeated: ${repeated.join(', ')}`);
    }
    const families = await this.prisma.libraryFamily.findMany();
    const kinds = new Map(families.map((item) => [item.slug, item]));
    for (const entry of input.entries) {
      const family = kinds.get(entry.family);
      if (!family) {
        throw badRequest('unknown_family', `family '${entry.family}'`);
      }
      this.check(entry.source, family.scriptKind);
    }
    const familyIds = [
      ...new Set(
        input.entries.flatMap((entry) => kinds.get(entry.family)?.id ?? []),
      ),
    ];
    const editable = await this.families(principal, familyIds, 'edit');
    if (editable.size !== familyIds.length) {
      throw forbidden('forbidden', 'library_family#edit');
    }
    return this.prisma.$transaction(async (tx) => {
      let categoriesCreated = 0;
      let created = 0;
      let updated = 0;
      for (const entry of input.entries) {
        const family = kinds.get(entry.family);
        if (!family) continue;
        const found = await tx.libraryCategory.findUnique({
          where: {
            familyId_slug: { familyId: family.id, slug: entry.category },
          },
        });
        const category =
          found ??
          (await tx.libraryCategory.create({
            data: {
              familyId: family.id,
              slug: entry.category,
              name: humanize(entry.category),
            },
          }));
        if (!found) categoriesCreated += 1;
        const existing = await tx.libraryEntry.findUnique({
          where: { familyId_slug: { familyId: family.id, slug: entry.slug } },
          select: { id: true },
        });
        const data = entryData(entry, family.id, category.id);
        if (existing) {
          await tx.libraryEntry.update({
            where: { id: existing.id },
            data,
          });
          updated += 1;
        } else {
          await tx.libraryEntry.create({ data });
          created += 1;
        }
      }
      return { created, updated, categoriesCreated };
    });
  }

  private async family(slug: string) {
    const family = await this.prisma.libraryFamily.findUnique({
      where: { slug },
    });
    if (!family) throw badRequest('unknown_family', `family '${slug}'`);
    return family;
  }

  private async placement(
    familyId: string,
    categorySlug: string,
    create: boolean,
  ): Promise<Placement> {
    const found = await this.prisma.libraryCategory.findUnique({
      where: { familyId_slug: { familyId, slug: categorySlug } },
    });
    if (found) return { familyId, categoryId: found.id };
    if (!create) {
      throw badRequest('unknown_category', `category '${categorySlug}'`);
    }
    const made = await this.prisma.libraryCategory.create({
      data: {
        familyId,
        slug: categorySlug,
        name: humanize(categorySlug),
      },
    });
    return { familyId, categoryId: made.id };
  }

  private check(source: string, scriptKind: string): void {
    const problem = sourceProblem(source, scriptKind);
    if (problem) throw badRequest('invalid_source', problem);
  }
}
