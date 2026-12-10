# 検証記録

確認日 2026-12-09（JST）。Microsoft Support、Microsoft Learn、Google、Mozilla、Git、Blender、Unity、OBSなど、製品の発行元やプロジェクトの公式資料を参照しました。資料は122件で、117件は本文を取得し、Blenderの5件は検索で入手した公式マニュアルの抜粋を使用しました。資料ごとの取得経路は data/sources.json の retrieval に記録しています。opened はページの本文取得、search_excerpt は検索結果中の抜粋の取得を表します。

## 確認した違いの例

- Windows 11のWin+Aはクイック設定を、Windows 10ではアクション センターを開きます。[Windowsのキーボード ショートカット](https://support.microsoft.com/en-us/accessibility/windows/keyboard-shortcuts-in-windows)
- Microsoft日本語IMEはJIS配列とUS配列で切り替えキーが異なり、F6〜F10は未確定の入力文字列に作用します。[Microsoft 日本語 IME](https://support.microsoft.com/ja-jp/windows/hardware/input-devices/microsoft-japanese-ime)
- Chrome・EdgeとFirefoxではプライベートウィンドウを開く組み合わせが異なります。[Chrome](https://support.google.com/chrome/answer/157179) · [Edge](https://support.microsoft.com/en-gb/edge/keyboard-shortcuts-in-microsoft-edge) · [Firefox](https://support.mozilla.org/en-US/kb/keyboard-shortcuts-perform-firefox-tasks-quickly)
- ExcelのF4は数式の参照を選択中か、通常操作中かで役割が変わります。Web版はブラウザのショートカットとの競合も考慮します。[Excel](https://support.microsoft.com/en-us/accessibility/excel/keyboard-shortcuts-in-excel)
- 新しいOutlookとクラシックOutlookでは予約送信の入口が異なります。[Outlookの予約送信](https://support.microsoft.com/en-us/outlook/mail/delay-or-schedule-sending-email-messages-in-outlook)

## データと実機の結果

- 241項目、16カテゴリ、122資料、446件の関連参照、7コレクション、4比較の整合性検査に合格しました。内訳は基本123、応用107、上級11です。検索用の操作文字列を109項目に登録しています。
- 24件の代表クエリーで意図した項目を検索対象の各フィールドから取り出せることを確認しました。これはデータの検索適性の検査です。Antigravity側の検索UIとランキングは今後の実装対象です。
- Windows 11 26H2、ビルド26300.9974でPowerShellの現在位置・一覧表示、角かっこを含むパスの文字どおりの参照、既知のSHA-256値との一致を確認しました。該当3項目の local_runtime は passed です。
- そのほかの項目は資料に照らして点検しました。物理キーボード、各アプリの版、組織管理端末、Windows 10のGUIでの実操作は未検証です。UI名や提供条件の差は、環境と注意点の欄を参照してください。

