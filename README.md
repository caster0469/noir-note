# NoirNote

Noir ブランドの静かで集中できる学習ノートアプリ。  
GoodNotes の「科目ごとの本・PDF との並列学習」と、Notion の「整理されたブロック編集」を掛け合わせたデスクトップアプリです。

## コンセプト

- モノクローム基調の落ち着いた UI（Dark デフォルト / Light 切り替え対応）
- 1px のヘアラインボーダーと余白による静かな情報設計
- ローカルファーストで動作し、外部サービス連携は任意

## 主な機能（計画）

- **縦長ブック形式の Home**: 科目・ノートを縦長ブックの表紙で一覧管理
- **ブロックエディタ + 縦書き**: 見出し・箇条書き・数式・コードなどのブロック編集と、国語・古文向けの縦書き表示
- **構造化 Diagram Block**: フリーハンドペンを使わず、図形・矢印・ラベルで整理された図解を作成
- **Split PDF + ○/×/△ 採点スタンプ**: 問題・配布資料 PDF とノートを左右に並べ、○/×/△ の採点スタンプを記録
- **赤シート暗記復習**: 重要語句を隠し、採点結果と組み合わせて効率的に復習
- **Local Vault + 任意の GitHub バックアップ**: すべてのデータをローカルの Vault に保存し、必要に応じて GitHub へバックアップ
- **`.noirnote` エクスポート / インポート**: ノートや教材を単一アーカイブとして受け渡し・保管

## 技術スタック

- **Desktop**: Tauri v2 (Rust)
- **Frontend**: React / TypeScript / Vite
- **Icons**: Lucide (`lucide-react`)
- **Package Manager**: `pnpm`
- **Target Platforms**: Windows / macOS / Linux

## ローカル開発

### 前提条件

- Node.js (LTS)
- `pnpm`
- Rust (`rustup`)
- 各 OS 向けの Tauri v2 システム依存パッケージ（Linux では `webkit2gtk-4.1` など）

### セットアップ・起動

```bash
pnpm install
pnpm tauri dev
```

### ビルド確認

```bash
pnpm build
cargo check --manifest-path src-tauri/Cargo.toml
```

## ロードマップ

開発マイルストーンは [ROADMAP.md](./ROADMAP.md) を参照してください。