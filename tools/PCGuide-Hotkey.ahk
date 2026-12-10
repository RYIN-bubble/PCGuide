; PCGuide クイック呼び出し用 AutoHotkey v2 スクリプト（任意利用）
; Win + Shift + K で PCGuide のアプリウィンドウを即座に前面表示／最小化トグルします。
; 公開済みURLを使う場合は URL 変数をご自身の GitHub Pages / Cloudflare Pages URL に書き換えてください。

#Requires AutoHotkey v2.0
#SingleInstance Force

PCGUIDE_TITLE := "PCGuide"
PCGUIDE_LAUNCHER := A_ScriptDir "\Launch-Quick.cmd"

#+k:: {
    if WinExist(PCGUIDE_TITLE) {
        if WinActive(PCGUIDE_TITLE) {
            WinMinimize(PCGUIDE_TITLE)
        } else {
            WinRestore(PCGUIDE_TITLE)
            WinActivate(PCGUIDE_TITLE)
        }
    } else {
        Run(PCGUIDE_LAUNCHER, , "Hide")
    }
}
