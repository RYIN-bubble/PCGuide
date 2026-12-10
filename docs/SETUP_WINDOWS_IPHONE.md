# PCGuide — PC・iPhone 導入＆活用ガイド

本アプリはビルド不要の純粋な静的Webアプリ（PWA対応）です。既存の知識データベース（`data/manifest.json` 起点）を改変せずそのまま読み込みます。

---

## 1. Windows PCですぐ使う

1. フォルダ内の **`Start-PCGuide.cmd`** をダブルクリックします。
2. ローカルサーバーが起動し、ブラウザで `http://127.0.0.1:4173/` が自動で開きます。
3. アプリ内ではどこからでも **`/`** または **`Ctrl+K`** で逆引き検索へ即フォーカスできます。

---

## 2. iPhoneで使う（2つの方法）

### 方法A：PCが起動していなくても iPhone 単体で常時使う（おすすめ・オフラインPWA）
`C:\AIProjects\PCGuide` のファイル一式（`index.html`, `manifest.webmanifest`, `sw.js`, `assets/`, `src/`, `styles/`, `data/`）はサーバー処理が一切不要なため、無料の静的ホスティングへそのまま配置できます。

- **GitHub Pages の例**:
  1. GitHubリポジトリへ本プロジェクト一式をPush。
  2. Settings → Pages → Deploy from a branch（`main` / `/ (root)`）を有効化。
  3. 発行された HTTPS URL を **iPhone の Safari** で開く。
  4. 画面下の共有ボタン（□↑）→ **「ホーム画面に追加」** をタップ。
- **Cloudflare Pages / Netlify Drop の例**:
  - フォルダをドラッグ＆ドロップするだけで即時 HTTPS URL が発行されます。

一度ホーム画面から開くと、Service Worker（`sw.js`）がアプリ本体と `data/manifest.json` 配下の全241項目を端末内へキャッシュするため、**以後はPCの電源が切れていても、機内モード・オフラインでも全機能が快適に動作します**。

### 方法B：同じWi-Fi経由で今すぐローカル試用する
1. PCで `Start-PCGuide.cmd` を起動すると、黒いウィンドウに `iPhone用URL : http://192.168.x.x:4173/` が表示されます。
2. 同じWi-Fiに接続したiPhoneのSafariでそのURLを開きます。
   - ※ 接続できない場合は、Windows Defender ファイアウォールで初回接続許可またはポート `4173`（プライベートネットワーク）の受信を許可してください。
   - ※ iPhone Safari の Service Worker（完全オフラインPWA）は HTTPS 環境（方法A）で最も確実に動作します。

---

## 3. PC ↔ iPhone の習得状況同期（サーバー・アカウント不要）

アプリ内の **「記録・同期」→「PC↔iPhone同期」** から3通りの方法で同期できます。取り込み時はデフォルトで **スマートマージ**（両端末の「習得済み・お気に入り・発見・メモ」を損なわず統合）されます。

1. **QRコード同期**: PC画面に表示されたQRコードをiPhoneカメラで読み取ってURLを開くだけで自動マージ。
2. **同期コード（`PCG1....`）**: 短い文字列をコピーしてiCloudメモ・LINE Keep・AirDrop等で送り、別端末へ貼り付けてマージ（メモ込み）。
3. **JSONファイル**: 完全バックアップとして書き出し・読み込み。

---

## 4. Windowsグローバルショートカットで作業中に即呼び出す

EXE化せずに、Windows標準機能または AutoHotkey で作業中どこからでも即呼び出しできます。

### Windows標準ショートカット（常駐ソフト不要・`Ctrl+Alt+K`）
PowerShellで以下を実行すると、スタートメニューにホットキー付きショートカットが作成されます（Edge/Chromeのアドレスバーなし `--app` ウィンドウで軽量起動）：

```powershell
Set-Location -LiteralPath 'C:\AIProjects\PCGuide'
powershell -ExecutionPolicy Bypass -File .\tools\Register-GlobalShortcut.ps1
```

静的ホスティングURLを直接開きたい場合：
```powershell
powershell -ExecutionPolicy Bypass -File .\tools\Register-GlobalShortcut.ps1 -RemoteUrl "https://<あなたのURL>/"
```

### AutoHotkey v2（`Win+Shift+K` で表示／最小化を瞬時トグル）
AutoHotkey v2 を利用している場合は、`tools/PCGuide-Hotkey.ahk` を実行（またはスタートアップ登録）してください。

---

## 5. 将来の知識データ追加について

`data/entries.json` や `data/sources.json`、`data/taxonomy.json`、`data/discovery.json`、`data/manifest.json` を `README.md` の規約どおりに更新すれば、**アプリ側のコード変更・再ビルドは一切不要**で、新しい項目が検索・カテゴリ・キーボード図鑑・発見モード・クイズへ自動反映されます。更新後は `node ./verify.mjs` で整合性を確認してください。
