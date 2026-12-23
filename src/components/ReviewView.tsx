import { useState } from "react";

type ReviewTab = "list" | "redsheet";

export function ReviewView() {
  const [activeTab, setActiveTab] = useState<ReviewTab>("list");

  return (
    <section className="ide-view" aria-labelledby="review-title">
      <header className="ide-view-header">
        <div className="ide-view-heading">
          <h1 id="review-title" className="ide-view-title">
            復習
          </h1>
          <span className="ide-view-subtitle">
            採点スタンプ（×・△）と赤シート暗記モード
          </span>
        </div>
      </header>

      <div className="review-stats-strip" role="group" aria-label="復習統計">
        <div className="review-stat-cell">
          <span className="review-stat-label">対象</span>
          <span className="review-stat-value">0件</span>
        </div>
        <div className="review-stat-cell">
          <span className="review-stat-label is-crimson">×</span>
          <span className="review-stat-value">0件</span>
        </div>
        <div className="review-stat-cell">
          <span className="review-stat-label is-yellow">△</span>
          <span className="review-stat-value">0件</span>
        </div>
        <div className="review-stat-cell">
          <span className="review-stat-label is-crimson">赤シート語句</span>
          <span className="review-stat-value">0件</span>
        </div>
      </div>

      <div className="flat-tabs" role="tablist" aria-label="復習ビュー切替">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "list"}
          className={`flat-tab${activeTab === "list" ? " is-active" : ""}`}
          onClick={() => setActiveTab("list")}
        >
          ×・△ 復習リスト
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "redsheet"}
          className={`flat-tab${activeTab === "redsheet" ? " is-active" : ""}`}
          onClick={() => setActiveTab("redsheet")}
        >
          赤シートモード
        </button>
      </div>

      <div className="review-panel" role="tabpanel">
        {activeTab === "list" ? (
          <div className="placeholder-panel">
            <p className="placeholder-title">復習対象の問題・ノートはありません</p>
            <p className="placeholder-copy">
              Milestone 3 で PDF 採点スタンプ（○ / × / △）と連動し、×・△ を付けた問題や関連ノートがここに一覧表示されます。
            </p>
            <div className="accent-swatches" aria-label="採点スタンプ色">
              <span className="swatch-item">
                <span className="swatch-dot crimson" aria-hidden="true" />
                × 要復習 / Crimson
              </span>
              <span className="swatch-item">
                <span className="swatch-dot yellow" aria-hidden="true" />
                △ あいまい / Yellow
              </span>
            </div>
          </div>
        ) : (
          <div className="placeholder-panel">
            <p className="placeholder-title">赤シート語句がまだありません</p>
            <p className="placeholder-copy">
              エディタで赤シートハイライトを付けた重要語句を、ここから教科横断で暗記テストできます（Milestone 3 で実装予定）。
            </p>
            <div className="accent-swatches" aria-label="赤シート仕様">
              <span className="swatch-item">
                <span className="swatch-dot crimson" aria-hidden="true" />
                赤シートマスク対象（エディタ上部の「赤シート」でプレビュー可能）
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
