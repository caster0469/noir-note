import { useEffect, useMemo, useRef, useState } from "react";
import { BookPlus, FilePlus, FileText, FolderOpen, Plus, Search, X } from "lucide-react";
import { formatRelativeTime } from "../lib/format";
import type { NotebookSummary, NoteSummary } from "../types/vault";

interface HomeViewProps {
  vaultPath: string | null;
  vaultError: string | null;
  isSelectingVault: boolean;
  isLoading: boolean;
  notebooks: NotebookSummary[];
  recentNotes: NoteSummary[];
  onSelectVaultFolder: () => void;
  onSelectNotebook: (slug: string) => void;
  onOpenNote: (note: NoteSummary) => void;
  onOpenCreateNotebook: () => void;
  onOpenCreateNote: () => void;
}

export function HomeView({
  vaultPath,
  vaultError,
  isSelectingVault,
  isLoading,
  notebooks,
  recentNotes,
  onSelectVaultFolder,
  onSelectNotebook,
  onOpenNote,
  onOpenCreateNotebook,
  onOpenCreateNote,
}: HomeViewProps) {
  const [query, setQuery] = useState("");
  const [isNewMenuOpen, setIsNewMenuOpen] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isNewMenuOpen) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      if (menuWrapRef.current && !menuWrapRef.current.contains(event.target as Node)) {
        setIsNewMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsNewMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isNewMenuOpen]);

  const notebookTitleBySlug = useMemo(() => {
    const map = new Map<string, string>();
    for (const nb of notebooks) {
      map.set(nb.slug, nb.title);
    }
    return map;
  }, [notebooks]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredNotebooks = useMemo(() => {
    if (!normalizedQuery) {
      return notebooks;
    }
    return notebooks.filter(
      (nb) =>
        nb.title.toLowerCase().includes(normalizedQuery) ||
        nb.slug.toLowerCase().includes(normalizedQuery)
    );
  }, [notebooks, normalizedQuery]);

  const filteredRecentNotes = useMemo(() => {
    if (!normalizedQuery) {
      return recentNotes;
    }
    return recentNotes.filter((note) => {
      const subjectTitle = notebookTitleBySlug.get(note.notebookSlug) ?? note.notebookSlug;
      return (
        note.title.toLowerCase().includes(normalizedQuery) ||
        subjectTitle.toLowerCase().includes(normalizedQuery) ||
        note.notebookSlug.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [recentNotes, notebookTitleBySlug, normalizedQuery]);

  if (!vaultPath) {
    return (
      <section className="vault-empty-state" aria-label="Vault not selected">
        <p className="vault-empty-title">No vault selected</p>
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
          Select Folder
        </button>
      </section>
    );
  }

  return (
    <section className="home-container" aria-label="Home">
      <div className="home-topbar">
        <div className="home-search-wrap">
          <Search size={14} strokeWidth={1.5} className="home-search-icon" aria-hidden="true" />
          <input
            type="text"
            className="home-search-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ノート・教科を検索..."
            aria-label="ノート・教科を検索"
          />
          {query ? (
            <button
              type="button"
              className="home-search-clear"
              onClick={() => setQuery("")}
              aria-label="検索をクリア"
            >
              <X size={13} strokeWidth={1.5} aria-hidden="true" />
            </button>
          ) : (
            <kbd className="home-search-kbd" aria-hidden="true">
              ⌘K
            </kbd>
          )}
        </div>

        <div className="new-menu-wrap" ref={menuWrapRef}>
          <button
            type="button"
            className="noir-button"
            aria-haspopup="menu"
            aria-expanded={isNewMenuOpen}
            onClick={() => setIsNewMenuOpen((open) => !open)}
          >
            <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
            New
          </button>

          {isNewMenuOpen && (
            <div className="new-menu-popover" role="menu" aria-label="新規作成">
              <button
                type="button"
                role="menuitem"
                className="new-menu-item"
                onClick={() => {
                  setIsNewMenuOpen(false);
                  onOpenCreateNote();
                }}
              >
                <FilePlus size={14} strokeWidth={1.5} className="new-menu-item-icon" aria-hidden="true" />
                新規ノート
              </button>
              <button
                type="button"
                role="menuitem"
                className="new-menu-item"
                onClick={() => {
                  setIsNewMenuOpen(false);
                  onOpenCreateNotebook();
                }}
              >
                <BookPlus size={14} strokeWidth={1.5} className="new-menu-item-icon" aria-hidden="true" />
                新規教科
              </button>
            </div>
          )}
        </div>
      </div>

      {vaultError && (
        <p className="vault-empty-error" role="alert" style={{ marginBottom: "24px" }}>
          {vaultError}
        </p>
      )}

      <section className="home-section" aria-labelledby="home-notebooks-heading">
        <div className="home-section-header">
          <h2 id="home-notebooks-heading" className="home-section-title">
            Notebooks
          </h2>
          {!isLoading && notebooks.length > 0 && (
            <span className="home-section-count">{filteredNotebooks.length}</span>
          )}
        </div>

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
        ) : filteredNotebooks.length === 0 ? (
          <div className="section-empty">
            <p className="section-empty-text">一致する教科はありません。</p>
          </div>
        ) : (
          <div className="notebooks-grid">
            {filteredNotebooks.map((nb) => (
              <button
                key={nb.id}
                type="button"
                className="book-card"
                onClick={() => onSelectNotebook(nb.slug)}
                aria-label={`${nb.title} (${nb.noteCount} ページ)`}
              >
                <span className="book-spine" aria-hidden="true" />
                <span className="book-cover">
                  <span className="book-meta-top">
                    {nb.defaultWritingMode === "vertical" && (
                      <span className="noir-badge noir-badge-quiet">縦書き</span>
                    )}
                  </span>
                  <span className="book-meta-bottom">
                    <span className="book-title">{nb.title}</span>
                    <span className="book-count">{nb.noteCount} ページ</span>
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="home-section" aria-labelledby="home-recent-heading">
        <div className="home-section-header">
          <h2 id="home-recent-heading" className="home-section-title">
            Recent
          </h2>
          {!isLoading && recentNotes.length > 0 && (
            <span className="home-section-count">{filteredRecentNotes.length}</span>
          )}
        </div>

        {isLoading && recentNotes.length === 0 ? (
          <div className="section-empty">
            <p className="section-empty-text">読み込み中...</p>
          </div>
        ) : recentNotes.length === 0 ? (
          <div className="section-empty">
            <p className="section-empty-text">ノートがまだありません。</p>
            <button
              type="button"
              className="noir-button noir-button-sm"
              onClick={notebooks.length > 0 ? onOpenCreateNote : onOpenCreateNotebook}
            >
              <Plus size={13} strokeWidth={1.75} aria-hidden="true" />
              {notebooks.length > 0 ? "新規ノート" : "新規教科"}
            </button>
          </div>
        ) : filteredRecentNotes.length === 0 ? (
          <div className="section-empty">
            <p className="section-empty-text">一致するノートはありません。</p>
          </div>
        ) : (
          <div className="note-list" role="list">
            {filteredRecentNotes.map((note) => {
              const subjectTitle = notebookTitleBySlug.get(note.notebookSlug) ?? note.notebookSlug;
              return (
                <button
                  key={note.id}
                  type="button"
                  role="listitem"
                  className="note-row"
                  onClick={() => onOpenNote(note)}
                >
                  <FileText size={14} strokeWidth={1.5} className="note-row-icon" aria-hidden="true" />
                  <span className="note-row-title">{note.title}</span>
                  <span className="note-row-badges">
                    <span className="noir-badge">{subjectTitle}</span>
                    {note.writingMode === "vertical" && (
                      <span className="noir-badge">縦書き</span>
                    )}
                  </span>
                  <span className="note-row-time">{formatRelativeTime(note.updatedAt)}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </section>
  );
}
