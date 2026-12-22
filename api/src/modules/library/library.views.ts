import { labelsOf } from './library.logic';
import type {
  LibraryCategoryView,
  LibraryEntryView,
  LibraryFamilyView,
} from './library.types';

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

export const entryView = (row: {
  id: string;
  slug: string;
  name: string;
  source: string;
  icon: string | null;
  seed: unknown;
  sortOrder: number;
  enabled: boolean;
  revision: number;
  updatedAt: Date;
  family: { slug: string };
  category: { slug: string };
}): LibraryEntryView => ({
  id: row.id,
  family: row.family.slug,
  category: row.category.slug,
  slug: row.slug,
  name: row.name,
  source: row.source,
  icon: row.icon,
  seed: asSeed(row.seed),
  sortOrder: row.sortOrder,
  enabled: row.enabled,
  revision: row.revision,
  updatedAt: row.updatedAt,
});

export const familyView = (row: {
  id: string;
  slug: string;
  scriptKind: string;
  name: string;
  labels: unknown;
  icon: string | null;
  sortOrder: number;
  _count: { categories: number; entries: number };
}): LibraryFamilyView => ({
  id: row.id,
  slug: row.slug,
  scriptKind: row.scriptKind,
  name: row.name,
  labels: labelsOf(row.labels),
  icon: row.icon,
  sortOrder: row.sortOrder,
  categoryCount: row._count.categories,
  entryCount: row._count.entries,
});

export const categoryView = (row: {
  id: string;
  slug: string;
  name: string;
  labels: unknown;
  icon: string | null;
  sortOrder: number;
  family: { slug: string };
  _count: { entries: number };
}): LibraryCategoryView => ({
  id: row.id,
  family: row.family.slug,
  slug: row.slug,
  name: row.name,
  labels: labelsOf(row.labels),
  icon: row.icon,
  sortOrder: row.sortOrder,
  entryCount: row._count.entries,
});
