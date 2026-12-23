import { BookOpen, Home, PanelLeft, RotateCcw, Settings } from "lucide-react";

export type NavView = "home" | "notebooks" | "review" | "settings";

interface LeftRailProps {
  activeView: NavView;
  isNoteActive: boolean;
  isExplorerOpen: boolean;
  onSelectView: (view: NavView) => void;
  onToggleExplorer: () => void;
}

const PRIMARY_ITEMS: ReadonlyArray<{
  id: Exclude<NavView, "settings">;
  label: string;
  Icon: typeof Home;
}> = [
  { id: "home", label: "ホーム", Icon: Home },
  { id: "notebooks", label: "ノート", Icon: BookOpen },
  { id: "review", label: "復習", Icon: RotateCcw },
];

export function LeftRail({
  activeView,
  isNoteActive,
  isExplorerOpen,
  onSelectView,
  onToggleExplorer,
}: LeftRailProps) {
  return (
    <aside className="left-rail" aria-label="ナビゲーションレール">
      <nav className="rail-nav" aria-label="ワークスペース">
        {PRIMARY_ITEMS.map(({ id, label, Icon }) => {
          const isActive =
            id === "notebooks"
              ? isNoteActive || activeView === "notebooks"
              : !isNoteActive && activeView === id;
          return (
            <button
              key={id}
              type="button"
              className={`rail-button${isActive ? " is-active" : ""}`}
              onClick={() => onSelectView(id)}
              aria-label={label}
              aria-current={isActive ? "page" : undefined}
              title={label}
            >
              <Icon size={17} strokeWidth={1.5} aria-hidden="true" />
            </button>
          );
        })}
      </nav>

      <div className="rail-bottom">
        <button
          type="button"
          className={`rail-button${isExplorerOpen ? " is-toggled" : ""}`}
          onClick={onToggleExplorer}
          aria-label="エクスプローラーを表示切替"
          aria-pressed={isExplorerOpen}
          title="エクスプローラー"
        >
          <PanelLeft size={17} strokeWidth={1.5} aria-hidden="true" />
        </button>

        <button
          type="button"
          className={`rail-button${!isNoteActive && activeView === "settings" ? " is-active" : ""}`}
          onClick={() => onSelectView("settings")}
          aria-label="設定"
          aria-current={!isNoteActive && activeView === "settings" ? "page" : undefined}
          title="設定"
        >
          <Settings size={17} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
