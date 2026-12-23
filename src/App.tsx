import { useEffect, useState } from "react";
import { FolderOpen, Moon, Sun } from "lucide-react";
import { LeftRail, type NavView } from "./components/LeftRail";
import { getVaultPath, pickVaultFolder, setVaultPath } from "./lib/vault";

type Theme = "dark" | "light";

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

function HomePlaceholder() {
  return (
    <section className="view-container" aria-labelledby="home-title">
      <header className="view-header">
        <p className="view-eyebrow">Home</p>
        <h1 id="home-title" className="view-title">
          Bookshelf
        </h1>
        <p className="view-description">
          縦長ブック形式で科目ごとのノートを一覧するホーム画面のプレースホルダーです。
        </p>
      </header>
      <div className="placeholder-panel">
        <p className="placeholder-title">Milestone 1 以降で実装予定</p>
        <p className="placeholder-copy">
          Local Vault 連携およびポートレートブック型の本棚レイアウトは後続マイルストーンで追加されます。
        </p>
      </div>
    </section>
  );
}

function NotebooksPlaceholder() {
  return (
    <section className="view-container" aria-labelledby="notebooks-title">
      <header className="view-header">
        <p className="view-eyebrow">Notebooks</p>
        <h1 id="notebooks-title" className="view-title">
          Editor Workspace
        </h1>
        <p className="view-description">
          ブロックエディタ・縦書き・構造化 Diagram Block・Split PDF を統合する作業領域です。
        </p>
      </header>
      <div className="placeholder-panel">
        <p className="placeholder-title">Milestone 1–3 で順次実装予定</p>
        <p className="placeholder-copy">
          TipTap ベースのブロック編集、縦書き切り替え、フリーハンド不要の Diagram Block、PDF 並列表示と採点スタンプをここへ配置します。
        </p>
      </div>
    </section>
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

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors in restricted webviews.
    }
  }, [theme]);

  useEffect(() => {
    let cancelled = false;
    getVaultPath()
      .then((path) => {
        if (!cancelled) {
          setVaultPathState(path);
        }
      })
      .catch(() => {
        // Ignore when running outside the Tauri runtime (e.g. plain Vite preview).
      });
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
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSelectingVault(false);
    }
  }

  return (
    <div className="app-shell">
      <LeftRail activeView={activeView} onSelectView={setActiveView} />

      <main className="main-pane">
        {activeView === "home" && <HomePlaceholder />}
        {activeView === "notebooks" && <NotebooksPlaceholder />}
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

        <div className="status-indicator" role="status" aria-live="polite">
          <span className="status-dot" aria-hidden="true" />
          <span>Local</span>
        </div>
      </main>
    </div>
  );
}
