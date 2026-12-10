# AGENTS — PCGuide プロジェクト開発規約

- 正本データは `data/manifest.json` を入口とする `data/*.json` である。アプリ改修時に既存JSONデータおよび `schema/` を破損・無断改変しないこと。
- UIのテキスト描画はすべて `textContent` ベースで行い、JSON文字列を `innerHTML` へ直接挿入しないこと。
- 新たにデータ項目が `data/entries.json` 等へ追加された場合でも、アプリ側コード修正なしで自動的に検索・カテゴリ・キーボード図鑑・発見・クイズへ反映される動的構造を維持すること。
- 変更後は必ず `node ./verify.mjs`（データ保全）および `node ./tests/app-logic.test.mjs`（アプリロジック検証）を実行すること。
