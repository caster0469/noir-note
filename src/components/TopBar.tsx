import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import type { NavView } from "./LeftRail";

export type TopMenuId = "file" | "view" | "sync";

export interface TopBarProps {
  vaultName: string;
  contextLabel: string | null;
  theme: "dark" | "light";
  isExplorerOpen: boolean;
  onToggleExplorer: () => void;
  onToggleTheme: () => void;
  onSelectVaultFolder: () => void;
  onOpenCreateNote: () => void;
  onOpenCreateNotebook: () => void;
  onSelectView: (view: NavView) => void;
  onOpenSyncSettings: () => void;
}

export function TopBar({
  vaultName,
  contextLabel,
  theme,
  isExplorerOpen,
  onToggleExplorer,
  onToggleTheme,
  onSelectVaultFolder,
  onOpenCreateNote,
  onOpenCreateNotebook,
  onSelectView,
  onOpenSyncSettings,
}: TopBarProps) {
  const [openMenu, setOpenMenu] = useState<TopMenuId | null>(null);
  const menuBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      if (menuBarRef.current && !menuBarRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenMenu(null);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenu]);

  function runAndClose(action: () => void) {
    setOpenMenu(null);
    action();
  }

  return (
    <header className="topbar" aria-label="メニューバー">
      <div className="topbar-left" ref={menuBarRef}>
        <span className="topbar-brand">NoirNote</span>

        <nav className="topbar-menus" aria-label="アプリケーションメニュー">
          <div className="topbar-menu-wrap">
            <button
              type="button"
              className={`topbar-menu-trigger${openMenu === "file" ? " is-open" : ""}`}
              aria-haspopup="menu"
              aria-expanded={openMenu === "file"}
              onClick={() => setOpenMenu((prev) => (prev === "file" ? null : "file"))}
              onMouseEnter={() => {
                if (openMenu && openMenu !== "file") {
                  setOpenMenu("file");
                }
              }}
            >
              ファイル
            </button>
            {openMenu === "file" && (
              <div className="topbar-dropdown" role="menu" aria-label="ファイル">
                <button
                  type="button"
                  role="menuitem"
                  className="topbar-dropdown-item"
                  onClick={() => runAndClose(onOpenCreateNote)}
                >
                  <span>新規ノート</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="topbar-dropdown-item"
                  onClick={() => runAndClose(onOpenCreateNotebook)}
                >
                  <span>新規教科</span>
                </button>
                <div className="topbar-dropdown-sep" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  className="topbar-dropdown-item"
                  onClick={() => runAndClose(onSelectVaultFolder)}
                >
                  <span>Vault フォルダを選択...</span>
                </button>
              </div>
            )}
          </div>

          <div className="topbar-menu-wrap">
            <button
              type="button"
              className={`topbar-menu-trigger${openMenu === "view" ? " is-open" : ""}`}
              aria-haspopup="menu"
              aria-expanded={openMenu === "view"}
              onClick={() => setOpenMenu((prev) => (prev === "view" ? null : "view"))}
              onMouseEnter={() => {
                if (openMenu && openMenu !== "view") {
                  setOpenMenu("view");
                }
              }}
            >
              表示
            </button>
            {openMenu === "view" && (
              <div className="topbar-dropdown" role="menu" aria-label="表示">
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={isExplorerOpen}
                  className="topbar-dropdown-item"
                  onClick={() => runAndClose(onToggleExplorer)}
                >
                  <span>エクスプローラー</span>
                  <span className="topbar-dropdown-check" aria-hidden="true">
                    {isExplorerOpen ? <Check size={12} strokeWidth={1.75} /> : null}
                  </span>
                </button>
                <div className="topbar-dropdown-sep" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  className="topbar-dropdown-item"
                  onClick={() => runAndClose(() => onSelectView("home"))}
                >
                  <span>ホーム</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="topbar-dropdown-item"
                  onClick={() => runAndClose(() => onSelectView("notebooks"))}
                >
                  <span>ノート</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="topbar-dropdown-item"
                  onClick={() => runAndClose(() => onSelectView("review"))}
                >
                  <span>復習</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="topbar-dropdown-item"
                  onClick={() => runAndClose(() => onSelectView("settings"))}
                >
                  <span>設定</span>
                </button>
                <div className="topbar-dropdown-sep" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  className="topbar-dropdown-item"
                  onClick={() => runAndClose(onToggleTheme)}
                >
                  <span>テーマ切替</span>
                  <span className="topbar-dropdown-meta">
                    {theme === "dark" ? "Light" : "Dark"}
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className="topbar-menu-wrap">
            <button
              type="button"
              className={`topbar-menu-trigger${openMenu === "sync" ? " is-open" : ""}`}
              aria-haspopup="menu"
              aria-expanded={openMenu === "sync"}
              onClick={() => setOpenMenu((prev) => (prev === "sync" ? null : "sync"))}
              onMouseEnter={() => {
                if (openMenu && openMenu !== "sync") {
                  setOpenMenu("sync");
                }
              }}
            >
              同期
            </button>
            {openMenu === "sync" && (
              <div className="topbar-dropdown" role="menu" aria-label="同期">
                <div className="topbar-dropdown-status">
                  <span className="topbar-status-dot" aria-hidden="true" />
                  <span>Local Vault</span>
                </div>
                <div className="topbar-dropdown-sep" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  className="topbar-dropdown-item"
                  disabled
                  title="Milestone 4 で実装予定"
                >
                  <span>GitHub 同期</span>
                  <span className="topbar-dropdown-meta">M4</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="topbar-dropdown-item"
                  disabled
                  title="Milestone 4 で実装予定"
                >
                  <span>.noirnote 書出</span>
                  <span className="topbar-dropdown-meta">M4</span>
                </button>
                <div className="topbar-dropdown-sep" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  className="topbar-dropdown-item"
                  onClick={() => runAndClose(onOpenSyncSettings)}
                >
                  <span>同期設定を開く...</span>
                </button>
              </div>
            )}
          </div>
        </nav>
      </div>

      <div className="topbar-right" aria-label="現在のワークスペース">
        <span className="topbar-vault-name">{vaultName}</span>
        {contextLabel && (
          <>
            <span className="topbar-context-sep" aria-hidden="true">
              /
            </span>
            <span className="topbar-context-name">{contextLabel}</span>
          </>
        )}
      </div>
    </header>
  );
}
