export interface StatusBarProps {
  vaultName: string;
  notebookCount: number;
  noteCount: number;
  modeLabel: string;
  isRedSheet: boolean;
  theme: "dark" | "light";
  onToggleTheme: () => void;
}

export function StatusBar({
  vaultName,
  notebookCount,
  noteCount,
  modeLabel,
  isRedSheet,
  theme,
  onToggleTheme,
}: StatusBarProps) {
  return (
    <footer className="statusbar" role="status" aria-live="polite">
      <div className="statusbar-left">
        <span className="statusbar-dot" aria-hidden="true" />
        <span className="statusbar-vault">{vaultName}</span>
        <span className="statusbar-sep" aria-hidden="true">
          ·
        </span>
        <span className="statusbar-sync">Local</span>
        {isRedSheet && (
          <>
            <span className="statusbar-sep" aria-hidden="true">
              ·
            </span>
            <span className="statusbar-redsheet">赤シート</span>
          </>
        )}
      </div>

      <div className="statusbar-right">
        <span className="statusbar-stat">
          {notebookCount} 教科 · {noteCount} ノート
        </span>
        <span className="statusbar-divider" aria-hidden="true" />
        <span className="statusbar-mode">{modeLabel}</span>
        <span className="statusbar-divider" aria-hidden="true" />
        <button
          type="button"
          className="statusbar-theme-btn"
          onClick={onToggleTheme}
          title="テーマを切り替え"
        >
          {theme === "dark" ? "Dark" : "Light"}
        </button>
      </div>
    </footer>
  );
}
