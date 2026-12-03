# OC-ARG（オープンキャンパス謎解き）

## 動かす
- 動作確認: `npx serve .` または VSCode拡張「Live Server」で起動（localhost で動く）
- 公開: GitHub Pages などHTTPSのサイトに置く（PWAはHTTPSが必要）

## 謎の答え・文章を変える
- `js/chat.js` の先頭（「設定・テキストデータ」）だけを書き換える

## PWA（ホーム画面に追加）
- `manifest.webmanifest`: アプリ名・色・アイコン
- `sw.js`: オフライン対応。**ネット優先**なので、`push` して数分後に開き直せば新しくなる
- `sw.js` の `VERSION` は、ふだん変えなくてよい（キャッシュを作り直したいときだけ上げる）
- `offline.html`: ネットがなく、まだ一度も開いていないときの画面
- アイコンは `icons/`（黒と水色）。変えるときは3枚とも同じ名前で差し替える
