import { Injectable } from '@nestjs/common';

import { conflict, notFound } from '@common/errors/api.errors';
import { PrismaService } from '@core/database/prisma.service';
import { Prisma } from '$prisma/client';
import {
  type CategoryQuery,
  type CreateCategory,
  type CreateFamily,
  type UpdateCategory,
  type UpdateFamily,
} from './library.schemas';
import { categoryView, familyView } from './library.views';
import type { LibraryCategoryView, LibraryFamilyView } from './library.types';

const UNIQUE_VIOLATION = 'P2002';
const NOT_FOUND = 'P2025';

const isPrismaError = (error: unknown, code: string): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

const familyCounts = {
  _count: { select: { categories: true, entries: true } },
} as const;
const categoryInclude = {
  family: { select: { slug: true } },
  _count: { select: { entries: true } },
} as const;

@Injectable()
export class TaxonomyService {
  constructor(private readonly prisma: PrismaService) {}

  async families(): Promise<LibraryFamilyView[]> {
    const rows = await this.prisma.libraryFamily.findMany({
      include: familyCounts,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map(familyView);
  }

  async createFamily(input: CreateFamily): Promise<LibraryFamilyView> {
    try {
      const row = await this.prisma.libraryFamily.create({
        data: input,
        include: familyCounts,
      });
      return familyView(row);
    } catch (error) {
      if (isPrismaError(error, UNIQUE_VIOLATION)) {
        throw conflict(
          'family_exists',
          `family '${input.slug}' already exists`,
        );
      }
      throw error;
    }
  }

  async updateFamily(
    id: string,
    input: UpdateFamily,
  ): Promise<LibraryFamilyView> {
    try {
      const row = await this.prisma.libraryFamily.update({
        where: { id },
        data: input,
        include: familyCounts,
      });
      return familyView(row);
    } catch (error) {
      if (isPrismaError(error, NOT_FOUND)) throw notFound('family_not_found');
      if (isPrismaError(error, UNIQUE_VIOLATION)) {
        throw conflict(
          'family_exists',
          'another family already uses this slug',
        );
      }
      throw error;
    }
  }

  async removeFamily(id: string): Promise<void> {
    const row = await this.prisma.libraryFamily.findUnique({
      where: { id },
      include: familyCounts,
    });
    if (!row) throw notFound('family_not_found');
    if (row._count.categories > 0 || row._count.entries > 0) {
      throw conflict(
        'family_in_use',
        `family '${row.slug}' still has ${String(row._count.categories)} categories and ${String(row._count.entries)} entries`,
      );
    }
    await this.prisma.libraryFamily.delete({ where: { id } });
  }

  async categories(query: CategoryQuery): Promise<LibraryCategoryView[]> {
    const rows = await this.prisma.libraryCategory.findMany({
      where: query.family ? { family: { slug: query.family } } : {},
      include: categoryInclude,
      orderBy: [
        { family: { sortOrder: 'asc' } },
        { sortOrder: 'asc' },
        { name: 'asc' },
      ],
    });
    return rows.map(categoryView);
  }

  async createCategory(input: CreateCategory): Promise<LibraryCategoryView> {
    const family = await this.prisma.libraryFamily.findUnique({
      where: { slug: input.family },
      select: { id: true },
    });
    if (!family) throw notFound('family_not_found', `family '${input.family}'`);
    try {
      const row = await this.prisma.libraryCategory.create({
        data: {
          familyId: family.id,
          slug: input.slug,
          name: input.name,
          icon: input.icon,
          toolbar: input.toolbar,
          sortOrder: input.sortOrder,
        },
        include: categoryInclude,
      });
      return categoryView(row);
    } catch (error) {
      if (isPrismaError(error, UNIQUE_VIOLATION)) {
        throw conflict(
          'category_exists',
          `category '${input.slug}' already exists in '${input.family}'`,
        );
      }
      throw error;
    }
  }

  async updateCategory(
    id: string,
    input: UpdateCategory,
  ): Promise<LibraryCategoryView> {
    try {
      const row = await this.prisma.libraryCategory.update({
        where: { id },
        data: input,
        include: categoryInclude,
      });
      return categoryView(row);
    } catch (error) {
      if (isPrismaError(error, NOT_FOUND)) throw notFound('category_not_found');
      if (isPrismaError(error, UNIQUE_VIOLATION)) {
        throw conflict(
          'category_exists',
          'another category of this family already uses this slug',
        );
      }
      throw error;
    }
  }

  async removeCategory(id: string): Promise<void> {
    const row = await this.prisma.libraryCategory.findUnique({
      where: { id },
      include: categoryInclude,
    });
    if (!row) throw notFound('category_not_found');
    if (row._count.entries > 0) {
      throw conflict(
        'category_in_use',
        `category '${row.slug}' still holds ${String(row._count.entries)} entries`,
      );
    }
    await this.prisma.libraryCategory.delete({ where: { id } });
  }
}
