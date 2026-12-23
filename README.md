# Vary Gear

Vial に対応したキーボード・左手デバイスのキーの割り当てを、ブラウザで変えるツールです。
キーコードを打たなくても、ファイルを探さなくても使えるように作っています。

- ブラウザの中だけで動きます。設定やファイルをサーバーに送りません
- デバイスとは WebHID でつながります（パソコンの Chrome / Edge）
- アイコンと文章はぜんぶ同梱。文字はパソコンに入っているフォントを使います。外のサイトからはなにも読みこみません

> Vary Gear は、DOIO・Vial・デバイスの作者さんの公式ツールではありません。

## 使いかた（開発）

```bash
npm ci
npm run dev        # http://localhost:5173
npm test           # Vitest（見学用の子＝モックで動きます）
npm run build      # dist/ に出ます（LICENSE と THIRD_PARTY_LICENSES.md もいっしょに）
npm run preview    # 本番と同じ安全の札（CSP など）でビルドを確かめる
```

本物のデバイスでのテスト（Mac・開発用）は `test/hw/` にあります。ふだんは走りません。

## しくみ（3つの階）

| 階 | 場所 | やること |
|---|---|---|
| 1 | `src/transport/` | デバイスとのお話し（WebHID・送ってよい命令の一覧・見学用の子） |
| 2 | `src/core/` | Vial の決まり（キーコード・.vil・定義・書きこみ・AI に渡すファイル） |
| 3 | `src/ui/`・`src/styles/`・`src/i18n/` | 画面・見た目・ことば（日本語・English・繁體中文） |

デバイスに送る命令は `src/transport/commands.ts` の一覧にあるものだけです。書きこみはキー1個・ダイヤル1個の割り当てだけで、
デバイスの中のプログラムを書きかえる命令や、ぜんぶを消す命令は送りません。

## ビルドのスイッチ

| 名前 | 値 | 意味 |
|---|---|---|
| `VITE_DEVICE_SAVE` | `on`（または なし） | 「デバイスに保存」を使える |
|  | `off` | 「デバイスに保存」は準備中にする（ファイルへの保存はできる） |


## ライセンス

- プログラム：**GPL-2.0-or-later**（`LICENSE`）。Vial（vial-gui・vial-qmk）の決まりにそって作っています
- 同梱している部品のライセンス：`THIRD_PARTY_LICENSES.md`
- **「Vary Gear」「Dolly HEX」の名前・ロゴ・イラストは、プログラムのライセンスには入りません。**
  改変したものを配るときは、これらを使わないでください
- `public/` の画像（`study.webp`・`bunny.webp`・`pad.svg`・`words.svg`・`ribbon.svg`）は、このイラストにあたります

## 使っている部品

| 名前 | 版 | ライセンス | 大きさ（node_modules） | どこで |
|---|---|---|---|---|
| react | 19.2.3 | MIT | 約 0.3 MB | 画面 |
| react-dom | 19.2.3 | MIT | 約 7.1 MB | 画面 |
| scheduler | 0.27.0 | MIT | 約 0.1 MB | 画面（react-dom といっしょに入る） |
| lucide | 1.94.0 | ISC | 約 36 MB（使う絵だけがビルドに入る） | チートシートのアイコン |

開発だけで使うもの：vite 7.3.8（MIT）・@vitejs/plugin-react 5.2.0（MIT）・vitest 4.1.12（MIT）・typescript 5.9.3（Apache-2.0）・
jsdom 27.4.0（MIT）・@testing-library/react 16.3.1（MIT）・@types/node 25.0.3・@types/react 19.2.7・@types/react-dom 19.2.3（MIT）。
版はすべて固定し、`package-lock.json` もいっしょに入れています。

ビルドの大きさ（1.0.0）：JavaScript 約 503 KB（gzip 約 167 KB）・CSS 約 49 KB・画像 約 233 KB。

## 見た目を変えるとき

色・角の丸み・影・すきま・文字の大きさは `src/styles/tokens.css` の札だけで決めています。
画面の部品には `vg-` ではじまる名前がついています。くわしくは `docs/design-notes.md`。
