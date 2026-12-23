import { Eye, EyeOff, FileText, Home, X } from "lucide-react";
import type { NoteSummary } from "../types/vault";

export interface TabBarProps {
  openTabs: NoteSummary[];
  activeTabId: string | null;
  isHomeActive: boolean;
  isVertical: boolean;
  isRedSheet: boolean;
  onSelectHome: () => void;
  onSelectTab: (noteId: string) => void;
  onCloseTab: (noteId: string) => void;
  onToggleVertical: () => void;
  onToggleRedSheet: () => void;
}

export function TabBar({
  openTabs,
  activeTabId,
  isHomeActive,
  isVertical,
  isRedSheet,
  onSelectHome,
  onSelectTab,
  onCloseTab,
  onToggleVertical,
  onToggleRedSheet,
}: TabBarProps) {
  const isNoteActive = activeTabId !== null;

  return (
    <div className="tabbar" role="tablist" aria-label="ワークスペースタブ">
      <div className="tabbar-tabs">
        <button
          type="button"
          role="tab"
          aria-selected={isHomeActive}
          className={`tabbar-tab${isHomeActive ? " is-active" : ""}`}
          onClick={onSelectHome}
        >
          <Home size={12} strokeWidth={1.6} className="tabbar-tab-icon" aria-hidden="true" />
          <span className="tabbar-tab-label">ホーム</span>
        </button>

        {openTabs.map((tab) => {
          const isActive = activeTabId === tab.id;
          return (
            <div
              key={tab.id}
              className={`tabbar-tab tabbar-note-tab${isActive ? " is-active" : ""}`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                className="tabbar-tab-trigger"
                onClick={() => onSelectTab(tab.id)}
                title={tab.relativePath}
              >
                <FileText
                  size={12}
                  strokeWidth={1.5}
                  className="tabbar-tab-icon"
                  aria-hidden="true"
                />
                <span className="tabbar-tab-label">{tab.title || "無題のノート"}</span>
              </button>
              <button
                type="button"
                className="tabbar-tab-close"
                aria-label={`${tab.title || "無題のノート"} を閉じる`}
                onClick={(event) => {
                  event.stopPropagation();
                  onCloseTab(tab.id);
                }}
              >
                <X size={11} strokeWidth={1.6} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      {isNoteActive && (
        <div className="tabbar-controls" aria-label="エディタ表示切替">
          <div className="tabbar-segmented" role="group" aria-label="表示モード">
            <button
              type="button"
              className="tabbar-seg-btn is-active"
              aria-pressed="true"
            >
              ノート
            </button>
            <button
              type="button"
              className="tabbar-seg-btn"
              disabled
              title="分割 PDF モード（Milestone 3 で実装予定）"
            >
              分割
            </button>
            <button
              type="button"
              className="tabbar-seg-btn"
              disabled
              title="図解キャンバス（Milestone 2 で実装予定）"
            >
              図解
            </button>
          </div>

          <span className="tabbar-ctrl-sep" aria-hidden="true" />

          <button
            type="button"
            className={`tabbar-toggle-btn${isVertical ? " is-active" : ""}`}
            aria-pressed={isVertical}
            onClick={onToggleVertical}
            title="縦書き / 横書きを切り替え"
          >
            <span className="tabbar-aa" aria-hidden="true">
              Aa
            </span>
            <span>縦書き</span>
          </button>

          <button
            type="button"
            className={`tabbar-toggle-btn is-redsheet${isRedSheet ? " is-active" : ""}`}
            aria-pressed={isRedSheet}
            onClick={onToggleRedSheet}
            title="赤シート暗記マスクを切り替え"
          >
            {isRedSheet ? (
              <EyeOff size={12} strokeWidth={1.6} aria-hidden="true" />
            ) : (
              <Eye size={12} strokeWidth={1.6} aria-hidden="true" />
            )}
            <span>赤シート</span>
          </button>
        </div>
      )}
    </div>
  );
}
