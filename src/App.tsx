import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CreateModal, type CreateModalMode } from "./components/CreateModal";
import { ExplorerSidebar } from "./components/ExplorerSidebar";
import { HomeView } from "./components/HomeView";
import { LeftRail, type NavView } from "./components/LeftRail";
import { NotebooksView } from "./components/NotebooksView";
import { NoteEditor, type NoteEditorActions } from "./components/NoteEditor";
import { ReviewView } from "./components/ReviewView";
import { SettingsView, type SettingsCategory } from "./components/SettingsView";
import { StatusBar } from "./components/StatusBar";
import { TabBar } from "./components/TabBar";
import { TopBar } from "./components/TopBar";
import { getVaultDisplayName } from "./lib/format";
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

interface CreateModalState {
  mode: CreateModalMode;
  initialNotebookSlug: string | null;
}

const THEME_STORAGE_KEY = "noirnote-theme";
const EXPLORER_STORAGE_KEY = "noirnote-explorer-open";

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

function getInitialExplorerOpen(): boolean {
  try {
    const saved = window.localStorage.getItem(EXPLORER_STORAGE_KEY);
    if (saved === "0") {
      return false;
    }
    if (saved === "1") {
      return true;
    }
  } catch {
    // Ignore storage access errors in restricted webviews.
  }
  return true;
}

function mergeUpdatedNotes(tabs: NoteSummary[], loadedAll: NoteSummary[]): NoteSummary[] {
  if (tabs.length === 0) {
    return tabs;
  }
  const byId = new Map<string, NoteSummary>();
  for (const note of loadedAll) {
    byId.set(note.id, note);
  }
  return tabs.map((tab) => byId.get(tab.id) ?? tab);
}

export default function App() {
  const [activeView, setActiveView] = useState<NavView>("home");
  const [settingsCategory, setSettingsCategory] = useState<SettingsCategory>("appearance");
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [isExplorerOpen, setIsExplorerOpen] = useState<boolean>(getInitialExplorerOpen);
  const [vaultPath, setVaultPathState] = useState<string | null>(null);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [isSelectingVault, setIsSelectingVault] = useState(false);
  const [isLoadingVaultData, setIsLoadingVaultData] = useState(false);
  const [notebooks, setNotebooks] = useState<NotebookSummary[]>([]);
  const [recentNotes, setRecentNotes] = useState<NoteSummary[]>([]);
  const [allNotes, setAllNotes] = useState<NoteSummary[]>([]);
  const [selectedNotebookSlug, setSelectedNotebookSlug] = useState<string | null>(null);
  const [openTabs, setOpenTabs] = useState<NoteSummary[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [activeWritingMode, setActiveWritingMode] = useState<WritingMode>("horizontal");
  const [isRedSheet, setIsRedSheet] = useState(false);
  const [createModal, setCreateModal] = useState<CreateModalState | null>(null);

  const editorActionsRef = useRef<NoteEditorActions | null>(null);

  const activeNote = useMemo(
    () => (activeTabId ? openTabs.find((tab) => tab.id === activeTabId) ?? null : null),
    [openTabs, activeTabId]
  );

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors in restricted webviews.
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(EXPLORER_STORAGE_KEY, isExplorerOpen ? "1" : "0");
    } catch {
      // Ignore storage access errors in restricted webviews.
    }
  }, [isExplorerOpen]);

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
      setOpenTabs((prev) => mergeUpdatedNotes(prev, loadedAll));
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

  const refreshNotesList = useCallback(async () => {
    try {
      const [loadedRecent, loadedAll] = await Promise.all([
        listRecentNotes(10),
        listRecentNotes(500),
      ]);
      setRecentNotes(loadedRecent);
      setAllNotes(loadedAll);
      setOpenTabs((prev) => mergeUpdatedNotes(prev, loadedAll));
    } catch {
      // Keep editor state undisturbed if background list refresh fails.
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
      setOpenTabs([]);
      setActiveTabId(null);
      await refreshVaultData();
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSelectingVault(false);
    }
  }

  function handleSelectNavView(view: NavView) {
    setActiveTabId(null);
    setActiveView(view);
  }

  function handleOpenNotebook(slug: string) {
    setActiveTabId(null);
    setSelectedNotebookSlug(slug);
    setActiveView("notebooks");
  }

  function handleOpenNote(note: NoteSummary) {
    setSelectedNotebookSlug(note.notebookSlug);
    setOpenTabs((prev) =>
      prev.some((tab) => tab.id === note.id) ? prev : [...prev, note]
    );
    setActiveTabId(note.id);
    setActiveWritingMode(note.writingMode);
  }

  function handleSelectTab(noteId: string) {
    const target = openTabs.find((tab) => tab.id === noteId);
    if (!target) {
      return;
    }
    setSelectedNotebookSlug(target.notebookSlug);
    setActiveTabId(target.id);
    setActiveWritingMode(target.writingMode);
  }

  function handleCloseTab(noteId: string) {
    const index = openTabs.findIndex((tab) => tab.id === noteId);
    if (index === -1) {
      return;
    }
    const nextTabs = openTabs.filter((tab) => tab.id !== noteId);
    setOpenTabs(nextTabs);

    if (activeTabId === noteId) {
      if (nextTabs.length === 0) {
        setActiveTabId(null);
        setActiveView("home");
      } else {
        const nextActive = nextTabs[Math.max(0, index - 1)];
        setActiveTabId(nextActive.id);
        setSelectedNotebookSlug(nextActive.notebookSlug);
        setActiveWritingMode(nextActive.writingMode);
      }
    }
  }

  const handleWritingModeLoaded = useCallback((noteId: string, mode: WritingMode) => {
    setActiveWritingMode(mode);
    setOpenTabs((prev) =>
      prev.map((tab) => (tab.id === noteId ? { ...tab, writingMode: mode } : tab))
    );
  }, []);

  const handleTitleChanged = useCallback((noteId: string, nextTitle: string) => {
    setOpenTabs((prev) =>
      prev.map((tab) => (tab.id === noteId ? { ...tab, title: nextTitle } : tab))
    );
  }, []);

  function handleToggleVertical() {
    if (!activeNote) {
      return;
    }
    const nextMode: WritingMode = activeWritingMode === "vertical" ? "horizontal" : "vertical";
    setActiveWritingMode(nextMode);
    setOpenTabs((prev) =>
      prev.map((tab) => (tab.id === activeNote.id ? { ...tab, writingMode: nextMode } : tab))
    );
    editorActionsRef.current?.setWritingMode(nextMode);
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
    setOpenTabs((prev) =>
      prev.some((tab) => tab.id === created.id) ? prev : [...prev, created]
    );
    setActiveTabId(created.id);
    setActiveWritingMode(created.writingMode);
  }

  const vaultName = getVaultDisplayName(vaultPath);

  const activeNoteNotebookTitle = activeNote
    ? (notebooks.find((nb) => nb.slug === activeNote.notebookSlug)?.title ??
      activeNote.notebookSlug)
    : "";

  const selectedNotebookTitle = selectedNotebookSlug
    ? (notebooks.find((nb) => nb.slug === selectedNotebookSlug)?.title ?? null)
    : null;

  const topbarContextLabel = activeNote
    ? activeNoteNotebookTitle
    : activeView === "notebooks"
      ? selectedNotebookTitle
      : activeView === "review"
        ? "復習"
        : activeView === "settings"
          ? "設定"
          : null;

  const statusModeLabel = activeNote
    ? activeWritingMode === "vertical"
      ? "縦書き"
      : "横書き"
    : activeView === "home"
      ? "ホーム"
      : activeView === "notebooks"
        ? "ノート"
        : activeView === "review"
          ? "復習"
          : "設定";

  const isHomeActive = !activeNote && activeView === "home";

  return (
    <div className="ide-shell">
      <TopBar
        vaultName={vaultName}
        contextLabel={topbarContextLabel}
        theme={theme}
        isExplorerOpen={isExplorerOpen}
        onToggleExplorer={() => setIsExplorerOpen((open) => !open)}
        onToggleTheme={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
        onSelectVaultFolder={() => void handleSelectVaultFolder()}
        onOpenCreateNote={() =>
          setCreateModal({
            mode: "note",
            initialNotebookSlug: selectedNotebookSlug ?? notebooks[0]?.slug ?? null,
          })
        }
        onOpenCreateNotebook={() =>
          setCreateModal({ mode: "notebook", initialNotebookSlug: null })
        }
        onSelectView={handleSelectNavView}
        onOpenSyncSettings={() => {
          setActiveTabId(null);
          setSettingsCategory("github");
          setActiveView("settings");
        }}
      />

      <div className="ide-body">
        <LeftRail
          activeView={activeView}
          isNoteActive={activeNote !== null}
          isExplorerOpen={isExplorerOpen}
          onSelectView={handleSelectNavView}
          onToggleExplorer={() => setIsExplorerOpen((open) => !open)}
        />

        {isExplorerOpen && (
          <ExplorerSidebar
            vaultPath={vaultPath}
            notebooks={notebooks}
            notes={allNotes}
            selectedNotebookSlug={selectedNotebookSlug}
            activeNoteId={activeNote?.id ?? null}
            isSelectingVault={isSelectingVault}
            onSelectVaultFolder={() => void handleSelectVaultFolder()}
            onSelectNotebook={handleOpenNotebook}
            onOpenNote={handleOpenNote}
            onOpenCreateNotebook={() =>
              setCreateModal({ mode: "notebook", initialNotebookSlug: null })
            }
            onOpenCreateNote={(notebookSlug) =>
              setCreateModal({ mode: "note", initialNotebookSlug: notebookSlug })
            }
            onCollapse={() => setIsExplorerOpen(false)}
          />
        )}

        <div className="ide-main-column">
          <TabBar
            openTabs={openTabs}
            activeTabId={activeTabId}
            isHomeActive={isHomeActive}
            isVertical={activeWritingMode === "vertical"}
            isRedSheet={isRedSheet}
            onSelectHome={() => handleSelectNavView("home")}
            onSelectTab={handleSelectTab}
            onCloseTab={handleCloseTab}
            onToggleVertical={handleToggleVertical}
            onToggleRedSheet={() => setIsRedSheet((prev) => !prev)}
          />

          <main className={`main-pane${activeNote ? " is-editor" : ""}`}>
            {activeNote ? (
              <NoteEditor
                note={activeNote}
                notebookTitle={activeNoteNotebookTitle}
                isVertical={activeWritingMode === "vertical"}
                isRedSheet={isRedSheet}
                actionsRef={editorActionsRef}
                onWritingModeLoaded={handleWritingModeLoaded}
                onTitleChanged={handleTitleChanged}
                onNoteSaved={refreshNotesList}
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
                    onSelectVaultFolder={() => void handleSelectVaultFolder()}
                    onSelectNotebook={handleOpenNotebook}
                    onOpenNote={handleOpenNote}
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
                    onSelectVaultFolder={() => void handleSelectVaultFolder()}
                    onSelectNotebook={setSelectedNotebookSlug}
                    onOpenNote={handleOpenNote}
                    onOpenCreateNotebook={() =>
                      setCreateModal({ mode: "notebook", initialNotebookSlug: null })
                    }
                    onOpenCreateNote={(notebookSlug) =>
                      setCreateModal({ mode: "note", initialNotebookSlug: notebookSlug })
                    }
                  />
                )}
                {activeView === "review" && <ReviewView />}
                {activeView === "settings" && (
                  <SettingsView
                    activeCategory={settingsCategory}
                    onSelectCategory={setSettingsCategory}
                    theme={theme}
                    onChangeTheme={setTheme}
                    vaultPath={vaultPath}
                    vaultError={vaultError}
                    isSelectingVault={isSelectingVault}
                    onSelectVaultFolder={() => void handleSelectVaultFolder()}
                    notebookCount={notebooks.length}
                    noteCount={allNotes.length}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>

      <StatusBar
        vaultName={vaultName}
        notebookCount={notebooks.length}
        noteCount={allNotes.length}
        modeLabel={statusModeLabel}
        isRedSheet={activeNote !== null && isRedSheet}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
      />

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
