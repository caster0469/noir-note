export type WritingMode = "horizontal" | "vertical";

export interface VaultSummary {
  path: string;
  schemaVersion: number;
  createdAt: string;
  notebookCount: number;
  noteCount: number;
}

export interface NotebookSummary {
  id: string;
  title: string;
  slug: string;
  defaultWritingMode: WritingMode;
  createdAt: string;
  noteCount: number;
}

export interface NoteSummary {
  id: string;
  title: string;
  slug: string;
  notebookSlug: string;
  relativePath: string;
  writingMode: WritingMode;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}
