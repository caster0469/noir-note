import { useCallback, useEffect, useState } from "react";
import { FolderOpen, Moon, Sun } from "lucide-react";
import { CreateModal, type CreateModalMode } from "./components/CreateModal";
import { HomeView } from "./components/HomeView";
import { LeftRail, type NavView } from "./components/LeftRail";
import { NotebooksView } from "./components/NotebooksView";
import { formatRelativeTime } from "./lib/format";
import {
  createNote,
  createNotebook,
  getVaultPath,
  listNotebooks,
  listRecentNotes,
  pickVaultFolder,
  setVaultPath,
} from "./lib/vault";
import type { NotebookSummary, NoteSummary, WritingMode } from "./types/vault";

type Theme = "dark" | "light";

interface ActiveNoteState {
  note: NoteSummary;
  source: "home" | "notebooks";
}

interface CreateModalState {
  mode: CreateModalMode;
  initialNotebookSlug: string | null;
}

const THEME_STORAGE_KEY = "noirnote-theme";

function getInitialTheme(): Theme {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted webviews.
  }
  return "dark";
}

interface NotePlaceholderViewProps {
  note: NoteSummary;
  notebookTitle: string;
  source: "home" | "notebooks";
  onBackHome: () => void;
  onBackNotebooks: (notebookSlug?: string) => void;
}

function NotePlaceholderView({
  note,
  notebookTitle,
  source,
  onBackHome,
  onBackNotebooks,
}: NotePlaceholderViewProps) {
  return (
    <article className="note-placeholder" aria-labelledby="note-placeholder-title">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <button type="button" className="breadcrumb-link" onClick={onBackHome}>
          Home
        </button>
        {source === "notebooks" && (
          <>
            <span className="breadcrumb-sep" aria-hidden="true">
              /
            </span>
            <button type="button" className="breadcrumb-link" onClick={() => onBackNotebooks()}>
              Notebooks
            </button>
          </>
        )}
        <span className="breadcrumb-sep" aria-hidden="true">
          /
        </span>
        <button
          type="button"
          className="breadcrumb-link"
          onClick={() => onBackNotebooks(note.notebookSlug)}
        >
          {notebookTitle}
        </button>
        <span className="breadcrumb-sep" aria-hidden="true">
          /
        </span>
        <span className="breadcrumb-current" aria-current="page">
          {note.title}
        </span>
      </nav>

      <header className="note-placeholder-header">
        <h1 id="note-placeholder-title" className="note-placeholder-title">
          {note.title}
        </h1>
        <div className="note-placeholder-meta">
          <span className="noir-badge">{notebookTitle}</span>
          {note.writingMode === "vertical" && <span className="noir-badge">縦書き</span>}
          <span>{formatRelativeTime(note.updatedAt)}</span>
          <span aria-hidden="true">·</span>
          <span className="note-placeholder-path">{note.relativePath}</span>
        </div>
      </header>

      <div className="placeholder-panel">
        <p className="placeholder-title">TipTap エディタは Milestone 1 で実装予定</p>
        <p className="placeholder-copy">
          ノートのメタデータと Markdown ファイルは Local Vault に保存されています。ブロック編集や縦書き表示はこの領域へ統合されます。
        </p>
      </div>
    </article>
  );
}

function ReviewPlaceholder() {
  return (
    <section className="view-container" aria-labelledby="review-title">
      <header className="view-header">
        <p className="view-eyebrow">Review</p>
        <h1 id="review-title" className="view-title">
          Red Sheet
        </h1>
        <p className="view-description">
          重要語句や採点スタンプの結果をもとに復習するビューです。
        </p>
      </header>
      <div className="placeholder-panel">
        <p className="placeholder-title">Milestone 3 で実装予定</p>
        <p className="placeholder-copy">
          赤シート暗記モードと ○/×/△ の振り返りフィルタがこの画面に追加されます。
        </p>
        <div className="accent-swatches" aria-label="Semantic accent palette">
          <span className="swatch-item">
            <span className="swatch-dot crimson" aria-hidden="true" />
            Red Sheet / Crimson
          </span>
          <span className="swatch-item">
            <span className="swatch-dot yellow" aria-hidden="true" />
            Marker / Yellow
          </span>
        </div>
      </div>
    </section>
  );
}

interface SettingsViewProps {
  theme: Theme;
  onChangeTheme: (theme: Theme) => void;
  vaultPath: string | null;
  vaultError: string | null;
  isSelectingVault: boolean;
  onSelectVaultFolder: () => void;
}

function SettingsView({
  theme,
  onChangeTheme,
  vaultPath,
  vaultError,
  isSelectingVault,
  onSelectVaultFolder,
}: SettingsViewProps) {
  return (
    <section className="view-container" aria-labelledby="settings-title">
      <header className="view-header">
        <p className="view-eyebrow">Settings</p>
        <h1 id="settings-title" className="view-title">
          Preferences
        </h1>
        <p className="view-description">外観やワークスペースの基本設定。</p>
      </header>

      <div className="settings-group">
        <div className="settings-row">
          <div>
            <p className="settings-label">Theme</p>
            <p className="settings-hint">Noir モノクローム配色の Dark / Light を切り替えます。</p>
          </div>

          <div className="segmented-control" role="group" aria-label="Theme selection">
            <button
              type="button"
              className={`segmented-option${theme === "dark" ? " is-active" : ""}`}
              aria-pressed={theme === "dark"}
              onClick={() => onChangeTheme("dark")}
            >
              <Moon size={14} strokeWidth={1.5} aria-hidden="true" />
              Dark
            </button>
            <button
              type="button"
              className={`segmented-option${theme === "light" ? " is-active" : ""}`}
              aria-pressed={theme === "light"}
              onClick={() => onChangeTheme("light")}
            >
              <Sun size={14} strokeWidth={1.5} aria-hidden="true" />
              Light
            </button>
          </div>
        </div>

        <div className="settings-row">
          <div className="settings-row-main">
            <p className="settings-label">Local Vault</p>
            <p className="settings-path" title={vaultPath ?? undefined}>
              {vaultPath ?? "Not set"}
            </p>
            {vaultError && (
              <p className="settings-error" role="alert">
                {vaultError}
              </p>
            )}
          </div>

          <button
            type="button"
            className="settings-button"
            onClick={onSelectVaultFolder}
            disabled={isSelectingVault}
          >
            <FolderOpen size={14} strokeWidth={1.5} aria-hidden="true" />
            Select Folder
          </button>
        </div>
      </div>
    </section>
  );
}

export default function App() {
  const [activeView, setActiveView] = useState<NavView>("home");
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [vaultPath, setVaultPathState] = useState<string | null>(null);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [isSelectingVault, setIsSelectingVault] = useState(false);
  const [isLoadingVaultData, setIsLoadingVaultData] = useState(false);
  const [notebooks, setNotebooks] = useState<NotebookSummary[]>([]);
  const [recentNotes, setRecentNotes] = useState<NoteSummary[]>([]);
  const [allNotes, setAllNotes] = useState<NoteSummary[]>([]);
  const [selectedNotebookSlug, setSelectedNotebookSlug] = useState<string | null>(null);
  const [activeNote, setActiveNote] = useState<ActiveNoteState | null>(null);
  const [createModal, setCreateModal] = useState<CreateModalState | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors in restricted webviews.
    }
  }, [theme]);

  const refreshVaultData = useCallback(async () => {
    setIsLoadingVaultData(true);
    try {
      const [loadedNotebooks, loadedRecent, loadedAll] = await Promise.all([
        listNotebooks(),
        listRecentNotes(10),
        listRecentNotes(500),
      ]);
      setNotebooks(loadedNotebooks);
      setRecentNotes(loadedRecent);
      setAllNotes(loadedAll);
      setSelectedNotebookSlug((prev) => {
        if (prev && loadedNotebooks.some((nb) => nb.slug === prev)) {
          return prev;
        }
        return loadedNotebooks[0]?.slug ?? null;
      });
      setVaultError(null);
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoadingVaultData(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialVault() {
      try {
        const path = await getVaultPath();
        if (cancelled) {
          return;
        }
        setVaultPathState(path);
        if (!path) {
          return;
        }
        setIsLoadingVaultData(true);
        try {
          const [loadedNotebooks, loadedRecent, loadedAll] = await Promise.all([
            listNotebooks(),
            listRecentNotes(10),
            listRecentNotes(500),
          ]);
          if (cancelled) {
            return;
          }
          setNotebooks(loadedNotebooks);
          setRecentNotes(loadedRecent);
          setAllNotes(loadedAll);
          setSelectedNotebookSlug(loadedNotebooks[0]?.slug ?? null);
          setVaultError(null);
        } catch (err) {
          if (!cancelled) {
            setVaultError(err instanceof Error ? err.message : String(err));
          }
        } finally {
          if (!cancelled) {
            setIsLoadingVaultData(false);
          }
        }
      } catch {
        // Ignore when running outside the Tauri runtime (e.g. plain Vite preview).
      }
    }

    loadInitialVault();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSelectVaultFolder() {
    setVaultError(null);
    setIsSelectingVault(true);
    try {
      const selected = await pickVaultFolder();
      if (!selected) {
        return;
      }
      const summary = await setVaultPath(selected);
      setVaultPathState(summary.path);
      setActiveNote(null);
      await refreshVaultData();
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSelectingVault(false);
    }
  }

  function handleSelectNavView(view: NavView) {
    setActiveNote(null);
    setActiveView(view);
  }

  function handleOpenNotebook(slug: string) {
    setActiveNote(null);
    setSelectedNotebookSlug(slug);
    setActiveView("notebooks");
  }

  function handleOpenNote(note: NoteSummary, source: "home" | "notebooks") {
    setSelectedNotebookSlug(note.notebookSlug);
    setActiveNote({ note, source });
  }

  async function handleCreateNotebook(title: string, defaultWritingMode: WritingMode) {
    const created = await createNotebook(title, defaultWritingMode);
    await refreshVaultData();
    setSelectedNotebookSlug(created.slug);
  }

  async function handleCreateNote(
    notebookSlug: string,
    title: string,
    writingMode: WritingMode
  ) {
    const created = await createNote(notebookSlug, title, writingMode);
    await refreshVaultData();
    setSelectedNotebookSlug(notebookSlug);
    setActiveNote({
      note: created,
      source: activeView === "notebooks" ? "notebooks" : "home",
    });
  }

  const activeNoteNotebookTitle = activeNote
    ? (notebooks.find((nb) => nb.slug === activeNote.note.notebookSlug)?.title ??
      activeNote.note.notebookSlug)
    : "";

  return (
    <div className="app-shell">
      <LeftRail activeView={activeView} onSelectView={handleSelectNavView} />

      <main className="main-pane">
        {activeNote ? (
          <NotePlaceholderView
            note={activeNote.note}
            notebookTitle={activeNoteNotebookTitle}
            source={activeNote.source}
            onBackHome={() => {
              setActiveNote(null);
              setActiveView("home");
            }}
            onBackNotebooks={(slug) => {
              setActiveNote(null);
              if (slug) {
                setSelectedNotebookSlug(slug);
              }
              setActiveView("notebooks");
            }}
          />
        ) : (
          <>
            {activeView === "home" && (
              <HomeView
                vaultPath={vaultPath}
                vaultError={vaultError}
                isSelectingVault={isSelectingVault}
                isLoading={isLoadingVaultData}
                notebooks={notebooks}
                recentNotes={recentNotes}
                onSelectVaultFolder={handleSelectVaultFolder}
                onSelectNotebook={handleOpenNotebook}
                onOpenNote={(note) => handleOpenNote(note, "home")}
                onOpenCreateNotebook={() =>
                  setCreateModal({ mode: "notebook", initialNotebookSlug: null })
                }
                onOpenCreateNote={() =>
                  setCreateModal({
                    mode: "note",
                    initialNotebookSlug: selectedNotebookSlug ?? notebooks[0]?.slug ?? null,
                  })
                }
              />
            )}
            {activeView === "notebooks" && (
              <NotebooksView
                vaultPath={vaultPath}
                vaultError={vaultError}
                isSelectingVault={isSelectingVault}
                isLoading={isLoadingVaultData}
                notebooks={notebooks}
                notes={allNotes}
                selectedNotebookSlug={selectedNotebookSlug}
                onSelectVaultFolder={handleSelectVaultFolder}
                onSelectNotebook={setSelectedNotebookSlug}
                onOpenNote={(note) => handleOpenNote(note, "notebooks")}
                onOpenCreateNotebook={() =>
                  setCreateModal({ mode: "notebook", initialNotebookSlug: null })
                }
                onOpenCreateNote={(notebookSlug) =>
                  setCreateModal({ mode: "note", initialNotebookSlug: notebookSlug })
                }
              />
            )}
            {activeView === "review" && <ReviewPlaceholder />}
            {activeView === "settings" && (
              <SettingsView
                theme={theme}
                onChangeTheme={setTheme}
                vaultPath={vaultPath}
                vaultError={vaultError}
                isSelectingVault={isSelectingVault}
                onSelectVaultFolder={handleSelectVaultFolder}
              />
            )}
          </>
        )}

        <div className="status-indicator" role="status" aria-live="polite">
          <span className="status-dot" aria-hidden="true" />
          <span>Local</span>
        </div>
      </main>

      {createModal && (
        <CreateModal
          mode={createModal.mode}
          notebooks={notebooks}
          initialNotebookSlug={createModal.initialNotebookSlug}
          onClose={() => setCreateModal(null)}
          onSwitchMode={(nextMode) =>
            setCreateModal((prev) =>
              prev ? { mode: nextMode, initialNotebookSlug: prev.initialNotebookSlug } : null
            )
          }
          onCreateNotebook={handleCreateNotebook}
          onCreateNote={handleCreateNote}
        />
      )}
    </div>
  );
}
