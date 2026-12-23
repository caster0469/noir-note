import { FolderOpen, Moon, Sun } from "lucide-react";

export type SettingsCategory =
  | "appearance"
  | "vault"
  | "github"
  | "shortcuts"
  | "data";

const CATEGORIES: ReadonlyArray<{ id: SettingsCategory; label: string }> = [
  { id: "appearance", label: "外観" },
  { id: "vault", label: "Vault・ストレージ" },
  { id: "github", label: "GitHub 同期" },
  { id: "shortcuts", label: "ショートカット" },
  { id: "data", label: "データ管理" },
];

const SHORTCUTS: ReadonlyArray<{ keys: string; description: string }> = [
  { keys: "⌘K / Ctrl+K", description: "ホームでノート・教科を検索" },
  { keys: "/", description: "エディタ内でブロック挿入メニューを表示" },
  { keys: "Enter", description: "タイトル入力欄から本文へ移動" },
  { keys: "Esc", description: "メニュー・モーダル・ポップアップを閉じる" },
];

export interface SettingsViewProps {
  activeCategory: SettingsCategory;
  onSelectCategory: (category: SettingsCategory) => void;
  theme: "dark" | "light";
  onChangeTheme: (theme: "dark" | "light") => void;
  vaultPath: string | null;
  vaultError: string | null;
  isSelectingVault: boolean;
  onSelectVaultFolder: () => void;
  notebookCount: number;
  noteCount: number;
}

export function SettingsView({
  activeCategory,
  onSelectCategory,
  theme,
  onChangeTheme,
  vaultPath,
  vaultError,
  isSelectingVault,
  onSelectVaultFolder,
  notebookCount,
  noteCount,
}: SettingsViewProps) {
  return (
    <section className="settings-layout" aria-labelledby="settings-title">
      <aside className="settings-sidebar" aria-label="設定カテゴリ">
        <div className="settings-sidebar-header">設定</div>
        <nav className="settings-nav">
          {CATEGORIES.map((category) => {
            const isActive = activeCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                className={`settings-nav-item${isActive ? " is-active" : ""}`}
                aria-current={isActive ? "true" : undefined}
                onClick={() => onSelectCategory(category.id)}
              >
                {category.label}
              </button>
            );
          })}
        </nav>
      </aside>

      <div className="settings-content">
        {activeCategory === "appearance" && (
          <>
            <header className="settings-section-header">
              <h1 id="settings-title" className="ide-view-title">
                外観
              </h1>
              <p className="settings-section-desc">
                Noir モノクローム配色のテーマを切り替えます。
              </p>
            </header>

            <div className="settings-group">
              <div className="settings-row">
                <div>
                  <p className="settings-label">テーマ</p>
                  <p className="settings-hint">Dark / Light モノクロームパレット。</p>
                </div>

                <div className="segmented-control" role="group" aria-label="テーマ選択">
                  <button
                    type="button"
                    className={`segmented-option${theme === "dark" ? " is-active" : ""}`}
                    aria-pressed={theme === "dark"}
                    onClick={() => onChangeTheme("dark")}
                  >
                    <Moon size={13} strokeWidth={1.5} aria-hidden="true" />
                    Dark
                  </button>
                  <button
                    type="button"
                    className={`segmented-option${theme === "light" ? " is-active" : ""}`}
                    aria-pressed={theme === "light"}
                    onClick={() => onChangeTheme("light")}
                  >
                    <Sun size={13} strokeWidth={1.5} aria-hidden="true" />
                    Light
                  </button>
                </div>
              </div>

              <div className="settings-row">
                <div>
                  <p className="settings-label">カラー設計</p>
                  <p className="settings-hint">
                    フラット 1px ボーダー / シャープ角 / グラデーション・影なし
                  </p>
                </div>
                <div className="accent-swatches is-inline" aria-label="セマンティックカラー">
                  <span className="swatch-item">
                    <span className="swatch-dot crimson" aria-hidden="true" />
                    Crimson
                  </span>
                  <span className="swatch-item">
                    <span className="swatch-dot yellow" aria-hidden="true" />
                    Yellow
                  </span>
                </div>
              </div>
            </div>
          </>
        )}

        {activeCategory === "vault" && (
          <>
            <header className="settings-section-header">
              <h1 id="settings-title" className="ide-view-title">
                Vault・ストレージ
              </h1>
              <p className="settings-section-desc">
                ノートを Markdown ファイルとして保存するローカルフォルダ。
              </p>
            </header>

            <div className="settings-group">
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

              <div className="settings-row">
                <div>
                  <p className="settings-label">保管データ</p>
                  <p className="settings-hint">現在の Vault 内の教科・ノート数。</p>
                </div>
                <span className="settings-mono-value">
                  {notebookCount} 教科 · {noteCount} ノート
                </span>
              </div>
            </div>
          </>
        )}

        {activeCategory === "github" && (
          <>
            <header className="settings-section-header">
              <h1 id="settings-title" className="ide-view-title">
                GitHub 同期
              </h1>
              <p className="settings-section-desc">
                任意の GitHub リポジトリバックアップ連携（Milestone 4 で実装予定）。
              </p>
            </header>

            <div className="settings-group">
              <div className="settings-row">
                <div>
                  <p className="settings-label">同期状態</p>
                  <p className="settings-hint">現在は Local Vault モードで動作しています。</p>
                </div>
                <span className="noir-badge">Local</span>
              </div>

              <div className="settings-row">
                <div>
                  <p className="settings-label">GitHub OAuth 接続</p>
                  <p className="settings-hint">
                    自動バックアップと履歴管理は Milestone 4 で追加されます。
                  </p>
                </div>
                <button type="button" className="settings-button" disabled>
                  接続（M4 予定）
                </button>
              </div>
            </div>
          </>
        )}

        {activeCategory === "shortcuts" && (
          <>
            <header className="settings-section-header">
              <h1 id="settings-title" className="ide-view-title">
                ショートカット
              </h1>
              <p className="settings-section-desc">
                キーボードで素早く操作するための主な割り当て。
              </p>
            </header>

            <div className="flat-table" role="table" aria-label="ショートカット一覧">
              <div className="flat-table-head" role="row">
                <span role="columnheader">キー</span>
                <span role="columnheader">操作</span>
              </div>
              {SHORTCUTS.map((item) => (
                <div key={item.keys} className="flat-table-row" role="row">
                  <span role="cell">
                    <kbd className="shortcut-kbd">{item.keys}</kbd>
                  </span>
                  <span role="cell" className="flat-table-cell-muted">
                    {item.description}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {activeCategory === "data" && (
          <>
            <header className="settings-section-header">
              <h1 id="settings-title" className="ide-view-title">
                データ管理
              </h1>
              <p className="settings-section-desc">
                `.noirnote` アーカイブ形式でのエクスポート / インポート（Milestone 4 で実装予定）。
              </p>
            </header>

            <div className="settings-group">
              <div className="settings-row">
                <div>
                  <p className="settings-label">.noirnote エクスポート</p>
                  <p className="settings-hint">
                    Vault 全体または選択した教科を単一ファイルとして書き出します。
                  </p>
                </div>
                <button type="button" className="settings-button" disabled>
                  エクスポート（M4）
                </button>
              </div>

              <div className="settings-row">
                <div>
                  <p className="settings-label">.noirnote インポート</p>
                  <p className="settings-hint">
                    エクスポート済みアーカイブをローカル Vault に取り込みます。
                  </p>
                </div>
                <button type="button" className="settings-button" disabled>
                  インポート（M4）
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
