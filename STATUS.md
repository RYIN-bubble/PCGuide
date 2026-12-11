# STATUS — PCGuide

最終更新: 2026-12-10

## 現在地
- **デザイン造形切替（v2.1.0）実装・検証PASS**: 温紙×マイルド橙の「マイルド立体 (2)」（`data-style="soft"`・既定）と「ハード操作盤 (現行)」（`data-style="atlas"`）をヘッダーの `◫ / ▣` スイッチおよび「記録・同期 → 設定」からいつでも切り替え可能に実装。GitHub Pages（`https://ryin-bubble.github.io/PCGuide/`）へ公開反映済み。
- **`Start-PCGuide.cmd` / `tools/Launch-Quick.cmd` 修正済み**: 純ASCII＋CRLF改行化＆ `tools/serve.mjs --open` によりダブルクリック起動問題を解消・実起動確認済み。
- **検証結果**:
  - `node ./verify.mjs`: PASS（241項目・16分野・122出典・既存データ完全保全）
  - `node ./tests/app-logic.test.mjs`: PASS（代表25検索クエリ＋全角入力、全109項目/139コンボのキーマッピング未マップ0、同期コード/JSONスマートマージ往復、オフラインQR生成、重複表示除去）
  - 実ブラウザQA（KEYCRAFT ATLAS v2.0.1、PC 1280×800 ライト/ダーク & iPhone 390×844）: コンソールエラー0・ネットワーク404 0・横はみ出し0で全項目PASS。
- **未検証項目**:
  - 実際のiPhone実機Safariでの「ホーム画面に追加」および静的ホスティング（GitHub Pages等）からのオフライン起動はユーザー環境での実施待ち。
  - `tools/Register-GlobalShortcut.ps1` によるOSスタートメニュー登録はユーザー明示実行前提のため未実行。

## 成果物パス
- プロジェクト正本: `C:\AIProjects\PCGuide`
- ローカル起動: `C:\AIProjects\PCGuide\Start-PCGuide.cmd`
- 導入ガイド: `C:\AIProjects\PCGuide\docs\SETUP_WINDOWS_IPHONE.md`
- レビュー用ZIP: `C:\AIProjects\PCGuide_Review.zip`
