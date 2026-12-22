import { BookOpen, Home, RotateCcw, Settings } from "lucide-react";

export type NavView = "home" | "notebooks" | "review" | "settings";

interface LeftRailProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
}

const PRIMARY_ITEMS: ReadonlyArray<{
  id: Exclude<NavView, "settings">;
  label: string;
  Icon: typeof Home;
}> = [
  { id: "home", label: "Home", Icon: Home },
  { id: "notebooks", label: "Notebooks", Icon: BookOpen },
  { id: "review", label: "Review", Icon: RotateCcw },
];

export function LeftRail({ activeView, onSelectView }: LeftRailProps) {
  return (
    <aside className="left-rail" aria-label="Primary navigation">
      <div className="rail-brand" aria-label="NoirNote">
        <span className="rail-mark" aria-hidden="true">
          N
        </span>
        <span className="rail-brand-label">NoirNote</span>
      </div>

      <nav className="rail-nav" aria-label="Workspace">
        {PRIMARY_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeView === id;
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
              <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
          );
        })}
      </nav>

      <div className="rail-bottom">
        <button
          type="button"
          className={`rail-button${activeView === "settings" ? " is-active" : ""}`}
          onClick={() => onSelectView("settings")}
          aria-label="Settings"
          aria-current={activeView === "settings" ? "page" : undefined}
          title="Settings"
        >
          <Settings size={18} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
