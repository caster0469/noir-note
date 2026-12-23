import { useEffect, useMemo, useRef, useState } from "react";
import { FileText, FileUp, FolderOpen, Plus, Search, X } from "lucide-react";
import { formatRelativeTime, getNoteBadges } from "../lib/format";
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
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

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
        note.notebookSlug.toLowerCase().includes(normalizedQuery) ||
        note.tags.some((tag) => tag.toLowerCase().includes(normalizedQuery))
      );
    });
  }, [recentNotes, notebookTitleBySlug, normalizedQuery]);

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
    <section className="home-container" aria-label="ホーム">
      <div className="home-topbar">
        <div className="home-search-wrap">
          <Search size={14} strokeWidth={1.5} className="home-search-icon" aria-hidden="true" />
          <input
            ref={searchInputRef}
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

        <div className="home-actions">
          <button
            type="button"
            className="noir-button"
            disabled
            title="PDF読込は Milestone 3 で実装予定"
          >
            <FileUp size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>+ PDF読込</span>
          </button>

          <button
            type="button"
            className="noir-button noir-button-primary"
            onClick={onOpenCreateNote}
          >
            <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>新規ノート</span>
          </button>
        </div>
      </div>

      {vaultError && (
        <p className="vault-empty-error" role="alert" style={{ marginBottom: "20px" }}>
          {vaultError}
        </p>
      )}

      <section className="home-section" aria-labelledby="home-notebooks-heading">
        <div className="home-section-header">
          <div className="home-section-title-wrap">
            <h2 id="home-notebooks-heading" className="home-section-title">
              ノート棚
            </h2>
            {!isLoading && notebooks.length > 0 && (
              <span className="home-section-count">{filteredNotebooks.length}</span>
            )}
          </div>

          <button
            type="button"
            className="home-inline-action"
            onClick={onOpenCreateNotebook}
          >
            <Plus size={12} strokeWidth={1.75} aria-hidden="true" />
            <span>新規教科</span>
          </button>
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
          <div className="home-section-title-wrap">
            <h2 id="home-recent-heading" className="home-section-title">
              最近のノート
            </h2>
            {!isLoading && recentNotes.length > 0 && (
              <span className="home-section-count">{filteredRecentNotes.length}</span>
            )}
          </div>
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
          <div className="recent-table" role="table" aria-label="最近のノート">
            <div className="recent-table-head" role="row">
              <span role="columnheader">ノート</span>
              <span role="columnheader">教科</span>
              <span role="columnheader">属性</span>
              <span role="columnheader" className="is-right">
                更新
              </span>
            </div>
            {filteredRecentNotes.map((note) => {
              const subjectTitle = notebookTitleBySlug.get(note.notebookSlug) ?? note.notebookSlug;
              const badges = getNoteBadges(note);
              return (
                <button
                  key={note.id}
                  type="button"
                  role="row"
                  className="recent-table-row"
                  onClick={() => onOpenNote(note)}
                >
                  <span role="cell" className="recent-cell-title">
                    <FileText
                      size={13}
                      strokeWidth={1.5}
                      className="note-row-icon"
                      aria-hidden="true"
                    />
                    <span className="note-row-title">{note.title}</span>
                  </span>
                  <span role="cell" className="recent-cell-subject">
                    <span className="noir-badge">{subjectTitle}</span>
                  </span>
                  <span role="cell" className="recent-cell-badges">
                    {badges.isVertical && <span className="noir-badge noir-badge-quiet">縦書き</span>}
                    {badges.hasDiagram && <span className="noir-badge noir-badge-quiet">図解</span>}
                    {badges.hasPdf && <span className="noir-badge noir-badge-quiet">PDF</span>}
                  </span>
                  <span role="cell" className="note-row-time">
                    {formatRelativeTime(note.updatedAt)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </section>
  );
}
