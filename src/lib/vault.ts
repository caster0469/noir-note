import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type {
  NotebookSummary,
  NoteSummary,
  VaultSummary,
  WritingMode,
} from "../types/vault";

export async function pickVaultFolder(): Promise<string | null> {
  const selected = await open({
    directory: true,
    multiple: false,
    title: "Select NoirNote Vault Folder",
  });
  return typeof selected === "string" ? selected : null;
}

export function getVaultPath(): Promise<string | null> {
  return invoke<string | null>("get_vault_path");
}

export function setVaultPath(path: string): Promise<VaultSummary> {
  return invoke<VaultSummary>("set_vault_path", { path });
}

export function listNotebooks(): Promise<NotebookSummary[]> {
  return invoke<NotebookSummary[]>("list_notebooks");
}

export function createNotebook(
  title: string,
  defaultWritingMode: WritingMode = "horizontal"
): Promise<NotebookSummary> {
  return invoke<NotebookSummary>("create_notebook", {
    title,
    defaultWritingMode,
  });
}

export function listRecentNotes(limit = 20): Promise<NoteSummary[]> {
  return invoke<NoteSummary[]>("list_recent_notes", { limit });
}

export function createNote(
  notebookSlug: string,
  title: string,
  writingMode: WritingMode = "horizontal"
): Promise<NoteSummary> {
  return invoke<NoteSummary>("create_note", {
    notebookSlug,
    title,
    writingMode,
  });
}

export function readNote(relativePath: string): Promise<string> {
  return invoke<string>("read_note", { relativePath });
}

export function writeNote(relativePath: string, content: string): Promise<void> {
  return invoke<void>("write_note", { relativePath, content });
}
