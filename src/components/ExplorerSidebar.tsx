import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Folder,
  FolderOpen,
  Hash,
  PanelLeftClose,
  Plus,
} from "lucide-react";
import { getNoteBadges } from "../lib/format";
import type { NotebookSummary, NoteSummary } from "../types/vault";

const PINNED_TAGS = ["テスト範囲", "PDF", "縦書き"] as const;

export interface ExplorerSidebarProps {
  vaultPath: string | null;
  notebooks: NotebookSummary[];
  notes: NoteSummary[];
  selectedNotebookSlug: string | null;
  activeNoteId: string | null;
  isSelectingVault: boolean;
  onSelectVaultFolder: () => void;
  onSelectNotebook: (slug: string) => void;
  onOpenNote: (note: NoteSummary) => void;
  onOpenCreateNotebook: () => void;
  onOpenCreateNote: (notebookSlug: string) => void;
  onCollapse: () => void;
}

function normalizeTag(tag: string): string {
  return tag.replace(/^#/, "").trim();
}

function matchesTag(note: NoteSummary, tag: string): boolean {
  const target = normalizeTag(tag).toLowerCase();
  const badges = getNoteBadges(note);
  if (target === "縦書き" && badges.isVertical) {
    return true;
  }
  if (target === "pdf" && badges.hasPdf) {
    return true;
  }
  return note.tags.some((t) => normalizeTag(t).toLowerCase() === target);
}

export function ExplorerSidebar({
  vaultPath,
  notebooks,
  notes,
  selectedNotebookSlug,
  activeNoteId,
  isSelectingVault,
  onSelectVaultFolder,
  onSelectNotebook,
  onOpenNote,
  onOpenCreateNotebook,
  onOpenCreateNote,
  onCollapse,
}: ExplorerSidebarProps) {
  const [collapsedSlugs, setCollapsedSlugs] = useState<Record<string, boolean>>({});
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const notesByNotebook = useMemo(() => {
    const map = new Map<string, NoteSummary[]>();
    for (const note of notes) {
      const list = map.get(note.notebookSlug) ?? [];
      list.push(note);
      map.set(note.notebookSlug, list);
    }
    return map;
  }, [notes]);

  const tagItems = useMemo(() => {
    const seen = new Set<string>();
    const ordered: string[] = [];

    for (const pinned of PINNED_TAGS) {
      seen.add(pinned.toLowerCase());
      ordered.push(pinned);
    }

    for (const note of notes) {
      for (const rawTag of note.tags) {
        const clean = normalizeTag(rawTag);
        if (!clean) {
          continue;
        }
        const key = clean.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          ordered.push(clean);
        }
      }
    }

    return ordered.map((tag) => ({
      tag,
      count: notes.filter((note) => matchesTag(note, tag)).length,
    }));
  }, [notes]);

  const taggedNotes = useMemo(() => {
    if (!selectedTag) {
      return [];
    }
    return notes.filter((note) => matchesTag(note, selectedTag));
  }, [notes, selectedTag]);

  function toggleFolder(slug: string) {
    setCollapsedSlugs((prev) => ({ ...prev, [slug]: !prev[slug] }));
  }

  return (
    <aside className="explorer-sidebar" aria-label="エクスプローラー">
      <div className="explorer-header">
        <span className="explorer-title">エクスプローラー</span>
        <div className="explorer-header-actions">
          {vaultPath && (
            <button
              type="button"
              className="explorer-icon-btn"
              onClick={onOpenCreateNotebook}
              aria-label="新規教科"
              title="新規教科"
            >
              <Plus size={13} strokeWidth={1.6} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="explorer-icon-btn"
            onClick={onCollapse}
            aria-label="エクスプローラーを閉じる"
            title="閉じる"
          >
            <PanelLeftClose size={13} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="explorer-body">
        <section className="explorer-section" aria-label="教科フォルダ">
          <div className="explorer-section-label">教科 / ノート</div>

          {!vaultPath ? (
            <div className="explorer-empty">
              <p className="explorer-empty-text">Vault 未選択</p>
              <button
                type="button"
                className="noir-button noir-button-sm explorer-empty-btn"
                onClick={onSelectVaultFolder}
                disabled={isSelectingVault}
              >
                <FolderOpen size={12} strokeWidth={1.5} aria-hidden="true" />
                フォルダを選択
              </button>
            </div>
          ) : notebooks.length === 0 ? (
            <div className="explorer-empty">
              <p className="explorer-empty-text">教科がありません</p>
              <button
                type="button"
                className="noir-button noir-button-sm explorer-empty-btn"
                onClick={onOpenCreateNotebook}
              >
                <Plus size={12} strokeWidth={1.6} aria-hidden="true" />
                新規教科
              </button>
            </div>
          ) : (
            <div className="explorer-tree" role="tree" aria-label="教科ツリー">
              {notebooks.map((nb) => {
                const isExpanded = !collapsedSlugs[nb.slug];
                const nbNotes = notesByNotebook.get(nb.slug) ?? [];
                const isSelectedNb = selectedNotebookSlug === nb.slug;

                return (
                  <div key={nb.id} className="tree-group" role="treeitem" aria-expanded={isExpanded}>
                    <div className={`tree-folder-row${isSelectedNb ? " is-selected" : ""}`}>
                      <button
                        type="button"
                        className="tree-folder-toggle"
                        onClick={() => toggleFolder(nb.slug)}
                        aria-label={isExpanded ? `${nb.title} を折りたたむ` : `${nb.title} を展開`}
                      >
                        {isExpanded ? (
                          <ChevronDown size={12} strokeWidth={1.6} aria-hidden="true" />
                        ) : (
                          <ChevronRight size={12} strokeWidth={1.6} aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        className="tree-folder-button"
                        onClick={() => {
                          onSelectNotebook(nb.slug);
                          if (!isExpanded) {
                            toggleFolder(nb.slug);
                          }
                        }}
                        title={nb.title}
                      >
                        {isExpanded ? (
                          <FolderOpen size={13} strokeWidth={1.5} className="tree-icon" aria-hidden="true" />
                        ) : (
                          <Folder size={13} strokeWidth={1.5} className="tree-icon" aria-hidden="true" />
                        )}
                        <span className="tree-folder-name">{nb.title}</span>
                        <span className="tree-folder-count">{nb.noteCount}</span>
                      </button>

                      <button
                        type="button"
                        className="tree-add-btn"
                        onClick={() => onOpenCreateNote(nb.slug)}
                        aria-label={`${nb.title} に新規ノート`}
                        title="新規ノート"
                      >
                        <Plus size={12} strokeWidth={1.6} aria-hidden="true" />
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="tree-children" role="group">
                        {nbNotes.length === 0 ? (
                          <div className="tree-empty-note">.md なし</div>
                        ) : (
                          nbNotes.map((note) => {
                            const isActive = activeNoteId === note.id;
                            return (
                              <button
                                key={note.id}
                                type="button"
                                role="treeitem"
                                aria-selected={isActive}
                                className={`tree-note-row${isActive ? " is-active" : ""}`}
                                onClick={() => onOpenNote(note)}
                                title={note.relativePath}
                              >
                                <FileText size={12} strokeWidth={1.5} className="tree-icon" aria-hidden="true" />
                                <span className="tree-note-name">{note.title}</span>
                                <span className="tree-note-ext">.md</span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="explorer-section explorer-tags-section" aria-label="タグ">
          <div className="explorer-section-label">タグ</div>
          <div className="explorer-tags-list">
            {tagItems.map(({ tag, count }) => {
              const isActive = selectedTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  className={`explorer-tag-row${isActive ? " is-active" : ""}`}
                  aria-pressed={isActive}
                  onClick={() => setSelectedTag((prev) => (prev === tag ? null : tag))}
                >
                  <span className="explorer-tag-main">
                    <Hash size={11} strokeWidth={1.7} className="tree-icon" aria-hidden="true" />
                    <span className="explorer-tag-name">{tag}</span>
                  </span>
                  <span className="explorer-tag-count">{count}</span>
                </button>
              );
            })}
          </div>

          {selectedTag && (
            <div className="explorer-tag-results" aria-label={`#${selectedTag} のノート`}>
              {taggedNotes.length === 0 ? (
                <div className="tree-empty-note">該当ノートなし</div>
              ) : (
                taggedNotes.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    className={`tree-note-row is-flat${activeNoteId === note.id ? " is-active" : ""}`}
                    onClick={() => onOpenNote(note)}
                    title={note.relativePath}
                  >
                    <FileText size={12} strokeWidth={1.5} className="tree-icon" aria-hidden="true" />
                    <span className="tree-note-name">{note.title}</span>
                    <span className="tree-note-ext">.md</span>
                  </button>
                ))
              )}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
