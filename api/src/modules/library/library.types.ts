export type Labels = Record<string, string>;

export interface LibraryEntryView {
  id: string;
  family: string;
  category: string;
  slug: string;
  name: string;
  source: string;
  icon: string | null;
  seed: Record<string, { bars: number; price: number }> | null;
  sortOrder: number;
  enabled: boolean;
  revision: number;
  updatedAt: Date;
}

export interface LibraryFamilyView {
  id: string;
  slug: string;
  scriptKind: string;
  name: string;
  labels: Labels;
  icon: string | null;
  sortOrder: number;
  categoryCount: number;
  entryCount: number;
}

export interface LibraryCategoryView {
  id: string;
  family: string;
  slug: string;
  name: string;
  labels: Labels;
  icon: string | null;
  sortOrder: number;
  entryCount: number;
}

export interface LibraryCatalogView {
  families: LibraryFamilyView[];
  categories: LibraryCategoryView[];
  entries: LibraryEntryView[];
}

export interface ImportResult {
  created: number;
  updated: number;
  categoriesCreated: number;
}
