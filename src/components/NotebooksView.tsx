import { useMemo } from "react";
import { FileText, FolderOpen, Plus } from "lucide-react";
import { formatRelativeTime, getNoteBadges } from "../lib/format";
import type { NotebookSummary, NoteSummary } from "../types/vault";

interface NotebooksViewProps {
  vaultPath: string | null;
  vaultError: string | null;
  isSelectingVault: boolean;
  isLoading: boolean;
  notebooks: NotebookSummary[];
  notes: NoteSummary[];
  selectedNotebookSlug: string | null;
  onSelectVaultFolder: () => void;
  onSelectNotebook: (slug: string) => void;
  onOpenNote: (note: NoteSummary) => void;
  onOpenCreateNotebook: () => void;
  onOpenCreateNote: (notebookSlug: string) => void;
}

export function NotebooksView({
  vaultPath,
  vaultError,
  isSelectingVault,
  isLoading,
  notebooks,
  notes,
  selectedNotebookSlug,
  onSelectVaultFolder,
  onSelectNotebook,
  onOpenNote,
  onOpenCreateNotebook,
  onOpenCreateNote,
}: NotebooksViewProps) {
  const selectedNotebook = useMemo(() => {
    if (notebooks.length === 0) {
      return null;
    }
    return (
      notebooks.find((nb) => nb.slug === selectedNotebookSlug) ?? notebooks[0]
    );
  }, [notebooks, selectedNotebookSlug]);

  const notebookNotes = useMemo(() => {
    if (!selectedNotebook) {
      return [];
    }
    return notes.filter((note) => note.notebookSlug === selectedNotebook.slug);
  }, [notes, selectedNotebook]);

  if (!vaultPath) {
    return (
      <section className="vault-empty-state" aria-label="Vault 未選択">
        <p className="vault-empty-title">Vault が選択されていません</p>
        {vaultError && (
          <p className="vault-empty-error" role="alert">
            {vaultError}
          </p>
        )}
        <button
          type="button"
          className="noir-button"
          onClick={onSelectVaultFolder}
          disabled={isSelectingVault}
        >
          <FolderOpen size={14} strokeWidth={1.5} aria-hidden="true" />
          フォルダを選択
        </button>
      </section>
    );
  }

  return (
    <section className="ide-view" aria-labelledby="notebooks-view-title">
      <header className="ide-view-header">
        <div className="ide-view-heading">
          <h1 id="notebooks-view-title" className="ide-view-title">
            ノート
          </h1>
          <span className="ide-view-subtitle">教科ごとのノート一覧と新規作成</span>
        </div>
        <button
          type="button"
          className="noir-button noir-button-sm"
          onClick={onOpenCreateNotebook}
        >
          <Plus size={12} strokeWidth={1.75} aria-hidden="true" />
          新規教科
        </button>
      </header>

      {vaultError && (
        <p className="vault-empty-error" role="alert" style={{ marginBottom: "16px" }}>
          {vaultError}
        </p>
      )}

      {isLoading && notebooks.length === 0 ? (
        <div className="section-empty">
          <p className="section-empty-text">読み込み中...</p>
        </div>
      ) : notebooks.length === 0 ? (
        <div className="section-empty">
          <p className="section-empty-text">教科がまだありません。</p>
          <button
            type="button"
            className="noir-button noir-button-sm"
            onClick={onOpenCreateNotebook}
          >
            <Plus size={13} strokeWidth={1.75} aria-hidden="true" />
            新規教科
          </button>
        </div>
      ) : (
        <div className="notebooks-split">
          <aside className="notebooks-sidebar" aria-label="教科一覧">
            <div className="notebooks-sidebar-header">
              <span className="home-section-title">全教科</span>
              <button
                type="button"
                className="icon-action-button"
                onClick={onOpenCreateNotebook}
                aria-label="新規教科"
                title="新規教科"
              >
                <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>

            <div className="notebooks-sidebar-list" role="list">
              {notebooks.map((nb) => {
                const isActive = selectedNotebook?.slug === nb.slug;
                return (
                  <button
                    key={nb.id}
                    type="button"
                    role="listitem"
                    className={`notebook-list-item${isActive ? " is-active" : ""}`}
                    aria-current={isActive ? "true" : undefined}
                    onClick={() => onSelectNotebook(nb.slug)}
                  >
                    <span className="notebook-list-title">{nb.title}</span>
                    <span className="notebook-list-count">{nb.noteCount}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          {selectedNotebook && (
            <div className="notebooks-main">
              <div className="notebooks-main-header">
                <div className="notebooks-main-heading">
                  <div className="notebooks-main-title-row">
                    <h2 className="notebooks-main-title">{selectedNotebook.title}</h2>
                    {selectedNotebook.defaultWritingMode === "vertical" && (
                      <span className="noir-badge">縦書き</span>
                    )}
                  </div>
                  <p className="notebooks-main-meta">{selectedNotebook.noteCount} ページ</p>
                </div>

                <button
                  type="button"
                  className="noir-button noir-button-sm noir-button-primary"
                  onClick={() => onOpenCreateNote(selectedNotebook.slug)}
                >
                  <Plus size={13} strokeWidth={1.75} aria-hidden="true" />
                  新規ノート
                </button>
              </div>

              {notebookNotes.length === 0 ? (
                <div className="section-empty">
                  <p className="section-empty-text">この教科にはまだノートがありません。</p>
                </div>
              ) : (
                <div className="note-list" role="list">
                  {notebookNotes.map((note) => {
                    const badges = getNoteBadges(note);
                    return (
                      <button
                        key={note.id}
                        type="button"
                        role="listitem"
                        className="note-row"
                        onClick={() => onOpenNote(note)}
                      >
                        <FileText size={13} strokeWidth={1.5} className="note-row-icon" aria-hidden="true" />
                        <span className="note-row-title">{note.title}</span>
                        <span className="note-row-badges">
                          {badges.isVertical && <span className="noir-badge noir-badge-quiet">縦書き</span>}
                          {badges.hasDiagram && <span className="noir-badge noir-badge-quiet">図解</span>}
                          {badges.hasPdf && <span className="noir-badge noir-badge-quiet">PDF</span>}
                        </span>
                        <span className="note-row-time">{formatRelativeTime(note.updatedAt)}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
