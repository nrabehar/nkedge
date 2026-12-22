export interface LibraryEntryView {
  id: string;
  kind: string;
  slug: string;
  category: string;
  name: string;
  source: string;
  icon: string | null;
  seed: Record<string, { bars: number; price: number }> | null;
  sortOrder: number;
  enabled: boolean;
  revision: number;
  updatedAt: Date;
}

export interface ImportResult {
  created: number;
  updated: number;
}
