# PCGuide

Windows PCを日常的に使うための日本語知識データベースです。2026年12月9日版は **16分野・241項目** です。目的別の7コレクションと、同じキーの動きが環境によって変わる4つの比較データを収録しています。

## ファイル

| ファイル | 内容 |
|---|---|
| data/manifest.json | データ版・スキーマ版、件数、読み込み先 |
| data/entries.json | 241項目の正本。UTF-8のJSON配列 |
| data/sources.json | 122件の公式資料。発行元・確認経路・URL |
| data/taxonomy.json | カテゴリ、Windows、アプリID、難易度、実行形態 |
| data/discovery.json | 目的別の読み順と、文脈で切り替わるキー比較 |
| schema/ | 上記の5ファイルに対応するJSON Schema Draft 2020-12 |
| verify.mjs | 依存パッケージ不要の整合性検査と検索例 |
| VERIFICATION.md | 検証結果と適用範囲 |

## 収録領域

| 分野 | 項目数 | 例 |
|---|---:|---|
| キー・文字編集 | 24 | 修飾キー、Home/End、Fn、Scroll Lock、単語単位の編集 |
| マウス・タッチパッド | 9 | 複数選択、背面スクロール、3本指・4本指 |
| Windowsの画面操作 | 20 | スナップ、仮想デスクトップ、タスク マネージャー、複数画面 |
| ファイル・フォルダー | 23 | 拡張子、完全パス、プレビュー、ZIP、OneDriveの版履歴 |
| システム・標準機能 | 22 | ストレージ、音声、画面キャプチャ、印刷、近距離共有 |
| アクセシビリティ | 6 | 拡大鏡、固定キー、ナレーター、ライブ キャプション |
| Webブラウザ | 25 | Chrome・Edge・Firefoxのタブ、プライベート閲覧、サイト権限 |
| 日本語入力 | 12 | JIS/US、IME切り替え、文字種変換、文節、音声入力 |
| Office共通・OneNote | 6 | 自動保存、PDF、リボン、ノート検索 |
| Word | 10 | 目次、見出し、校閲、セクション区切り |
| Excel | 20 | 参照、ピボット、Power Query、XLOOKUP、Web版との違い |
| PowerPoint | 7 | 発表時の操作、スライド マスター、整列 |
| Outlook | 4 | 検索、予約送信、カテゴリ、仕分けルール |
| 開発ツール | 28 | VS Code、Windows Terminal、PowerShell、Git、WSL、WinGet |
| PowerToys | 8 | FancyZones、OCR、一括改名、使用中プロセスの確認 |
| 制作ツール | 17 | Blender、Unity Editor、OBS Studio |

## Antigravityでの読み込み

入口は data/manifest.json です。filesの各パスをmanifest.jsonがあるディレクトリ基準で解決してください。1項目につき1つの永続的な id を使い、関連項目・出典・目的別コレクションをそれぞれIDで参照します。JSON内に表示HTMLは含まれません。UIでは内容をテキストとして描画してください。

項目の steps は実行順です。› はメニューの階層を表します。examples は活用例、cautions は条件や注意事項です。environment はOS・対象アプリ・実行形態・必要条件・分岐を保持します。Windows 11を主対象とし、Windows 10は従来環境での操作差を扱います。OS欄は操作の適用範囲を表すため、アプリの現行サポートやOSの更新提供状況とは別に確認してください。[MicrosoftのWindows 10サポート情報](https://support.microsoft.com/en-gb/windows/deployment/updates-lifecycle/windows-10-support-has-ended-on-october-14-2025)

検索には title、keywords、inputs、description、steps、examples、環境の製品名と分岐を使えます。タイトル・キーワード・操作キーの一致を優先し、本文と活用場面の部分一致を併用すると、機能名を知らない場合にも探せます。NFKC正規化と英字の小文字化に加え、+の前後の空白も揃えると「Ｃｔｒｌ ＋ Ｆ」のような入力を扱えます。inputsは検索用の操作文字列で、一部の主要なキーを登録しています。キーの仕様は手順と条件欄を合わせて参照してください。

絞り込みには category_id、level、environment.os_ids、environment.products[].id、environment.mode を使えます。discover用の導線では data/discovery.json の collections と comparisons、項目内の goals と related_ids が使えます。

## 追記と検査

既存IDは改題後も保持してください。データ追記時は sources.json の出典ID、taxonomy.json の分類、manifest.json の件数もそろえます。非互換なフィールド変更では schema_version を変更してください。出典を読み直した日と実機操作の結果は verification の別フィールドに記録します。

PowerShellからプロジェクトフォルダーを開いて次を実行すると、JSONの構造と文字コード、重複、参照、件数と代表検索を検査できます。

~~~powershell
Set-Location -LiteralPath 'C:\AIProjects\PCGuide'
node .\verify.mjs
~~~

