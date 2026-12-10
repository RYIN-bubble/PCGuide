# TASKS — PCGuide 実装タスク

- [x] 既存データ構造・スキーマ・`verify.mjs` 検証確認
- [x] PWA基盤（`manifest.webmanifest`, `sw.js`, SVG/PNGアイコン）整備
- [x] プロジェクト標準文書（`GOAL.md`, `SPEC.md`, `DECISIONS.md`, `TASKS.md`, `STATUS.md`, `AGENTS.md`）作成
- [x] コアモジュール実装（`dataLoader.js`, `keycaps.js`, `keyboardData.js`, `store.js`, `qr.js`）
- [x] UIビュー実装（検索・発見・キーボード図鑑・カテゴリ・練習/クイズ・マイ記録/同期・詳細モーダル）
- [x] 洗練されたPC/iPhone両対応CSSと `index.html` / `src/app.js` 統合
- [x] ローカル起動ツール（`Start-PCGuide.cmd`, `tools/serve.mjs`）、Windowsショートカット補助、導入ガイド作成
- [x] 単体テスト（検索25クエリ・キーボードマッピング・同期コード往復・QR生成）と `verify.mjs` 回帰確認
- [x] 実ブラウザ検証（PC 1280×800・iPhone 390×844 相当、コンソールエラー0・全機能操作確認・不具合修正後再検証）
- [x] レビュー用ZIP作成と `AI_BRAIN` 更新

## 次のステップ（ユーザー確認・運用フェーズ）
- [ ] iPhone実機での閲覧・操作感確認（LAN URL または GitHub Pages / Cloudflare Pages 静的公開→ホーム画面PWA追加）
- [ ] 必要に応じ `tools/Register-GlobalShortcut.ps1` で Windows `Ctrl+Alt+K` グローバルショートカットを登録
