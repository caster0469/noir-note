# Roadmap

NoirNote の段階的な開発計画（Milestone 0–4）です。

## Milestone 0 — 基盤・UI シェル

- [x] **M0-1**: Tauri v2 + React + TypeScript + Vite (`pnpm`) スキャフォールド
- [x] **M0-1**: Noir モノクロームのデザイントークン（Dark / Light テーマ対応）
- [x] **M0-1**: スリム左レールと基本プレースホルダー画面（Home / Notebooks / Review / Settings）
- [x] **M0-1**: 日本語 `README.md` / `ROADMAP.md`
- [ ] **M0-2**: ウィンドウ設定・ショートカット・基本設定永続化の整備

## Milestone 1 — Local Vault & 縦長ブック Home

- [ ] Local Vault の作成・選択・フォルダ構造定義（Rust 側ファイル I/O）
- [ ] 縦長ブック形式の Home 本棚 UI（科目・ノートの作成 / 編集 / 整理）
- [ ] ノートメタデータ保存とステータス表示の実状態連動

## Milestone 2 — ブロックエディタ & 縦書き・Diagram Block

- [ ] TipTap ベースのブロックエディタ統合
- [ ] 縦書きレイアウトモード（国語・古文・縦書きメモ対応）
- [ ] フリーハンドペン不要の構造化 Diagram Block（ノード・接続・ラベル編集）

## Milestone 3 — Split PDF & 採点スタンプ・赤シート復習

- [ ] PDF ビューア統合とノートとの Split 表示
- [ ] ○/×/△ 採点スタンプの配置・集計・問題別振り返り
- [ ] 赤シート暗記モードと Review 画面（復習フィルタ・進捗確認）

## Milestone 4 — 移行性・バックアップ・クロスプラットフォーム完成

- [ ] `.noirnote` 形式でのエクスポート / インポート
- [ ] 任意の GitHub バックアップ / 同期機能
- [ ] Windows / macOS / Linux 向けパッケージング・ビルド検証
