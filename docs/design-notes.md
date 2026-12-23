# 見た目の担当の方へ（Vary Gear 1.0.0）

画面の「見た目」を整えるための地図です。

## さわってよいところ・さわらないところ

| 場所 | さわってよい？ |
|---|---|
| `src/styles/tokens.css` | ○ 色・角の丸み・影・すきま・文字の大きさの札。まずここ |
| `src/styles/base.css` | ○ 部品の形。ただし色や大きさは札（`var(--vg-…)`）を使ってください |
| `public/` の画像・`src/ui/` の見た目の部分 | ○（クラス名と、絵の置き場所） |
| `src/transport/`・`src/core/` | × デバイスとのお話しと、Vial の決まり |
| `src/ui/session.ts` | × ボタンを押したときの動き |

- 画面の文字は、ぜんぶ `src/i18n/ja.json`（ほか en / zh-Hant）から出ています。文字を変えるときはそこを変えます
- 人のキャラクターは出しません。うさぎさんは `.vg-mascot`（空き箱）に入れてください
- 「ファームウェア」ということばは画面に出しません
- 外のサイトのフォント・画像は読みこめません（CSP で止まります）。使う絵はリポジトリに入れてください

## 札（tokens.css）

- `--vg-color-primary: #ae96d4` が基本の色。夜の色は `:root[data-theme="dark"]` の中で上書き
- キーの色：`--vg-color-key`・`--vg-color-key-selected`・`--vg-color-key-changed`・`--vg-color-key-pressed`・`--vg-color-key-lock`
- チートシートの色：`--vg-sheet-…`（印刷でも読めるように、白地＋濃い字）
- キー1個の大きさ：`--vg-key-unit`（64px）・すきま `--vg-key-gap`

## 画面ごとの部品

### 1. トップ（ラフ「1_トップ」）

| クラス | なに |
|---|---|
| `.vg-top` | トップ全体 |
| `.vg-top-title`・`.vg-top-lead` | 大きな見出し・説明 |
| `.vg-top-lang` | ことばボタン（大きなボタンの左上） |
| `.vg-start-button` | 「設定を開始する」。トップの大きなボタンはこれ1つ |
| `.vg-demo-link` | 「デバイスなしで見学する」 |
| `.vg-notice` | お知らせの箱（`--info`・`--ok`・`--error`） |
| `.vg-mascot` | うさぎさんの空き箱（どの画面にも右下に1つ） |

### 2. ふたつの道（ラフ「2_ふたつの道」）

| クラス | なに |
|---|---|
| `.vg-device-pill`・`.vg-device-name`・`.vg-device-status` | 「DollyHEX Pad・●接続中」の札 |
| `.vg-steps`・`.vg-step`（`--done`・`--current`） | 接続 → えらぶ → マッピング → デバイスに保存 |
| `.vg-paths` | カード2枚の並び（同じ大きさ） |
| `.vg-path-card`（`--normal`・`--words`） | 「ふつうにマッピング」「ことばでマッピング」 |
| `.vg-path-icon`・`.vg-path-card-title`・`.vg-path-card-desc` | カードの絵・題・説明 |
| `.vg-ai-note` | 「AIに渡しても…」の注意 |

はじめてつないだときの案内（`FirstPrompt`）

| クラス | なに |
|---|---|
| `.vg-first` | 案内の箱（`.vg-dialog` の中） |
| `.vg-choices`・`.vg-choice` | 2つからえらぶボタン。`--primary` が「このまま始める」（先に、いちばん目立つように） |
| `.vg-choice-icon`・`.vg-choice-text` | 絵・題と説明 |

### 3. ことばでマッピング（ラフ「3_ことばでマッピング」）

| クラス | なに |
|---|---|
| `.vg-words` | 左：キーボード／右：手順のパネル |
| `.vg-words-panel` | 右のパネル |
| `.vg-app-input`・`.vg-os-switch` | 使うソフト・Mac / Windows |
| `.vg-words-steps`・`.vg-words-step-num` | 4つの手順と番号の丸 |
| `.vg-ai-download` | 「AIに渡すファイルをダウンロード ♡」（いちばん大きく） |
| `.vg-ai-read` | 「AIの答えを読みこむ ♡」 |
| `.vg-ai-paste`・`.vg-ai-problems`・`.vg-ai-suggestions` | 貼りつけ・読めなかった理由・AIからの提案 |
| `.vg-shot`・`.vg-trouble` | スクショ・こまったときの紙 |

### 4. ふつうにマッピング（ラフ「4_ふつうにマッピング」）

| クラス | なに |
|---|---|
| `.vg-map` | 左：キーボード／右：えらんだキーの係 |
| `.vg-layer-tabs`・`.vg-layer-tab` | レイヤーのタブ（番号は 0 から・名前が大きい） |
| `.vg-layer-title`・`.vg-os-tag` | レイヤー名と「iPad・Mac」の札 |
| `.vg-keyboard-wrap`・`.vg-keyboard` | キーボードの絵 |
| `.vg-key` | キー1個。`--selected`・`--changed`・`--pressed`・`--lock`・`--mismatch`・`--unsure`・`--encoder` |
| `.vg-key-big--name` | レイヤーに移るキーの、レイヤーの名前（長いので小さめの字。64px のキーにおさまるように） |
| `.vg-key-big--combo` | 「Ctrl＋Shift＋Z」のような＋つきの字（小さめ。＋のところで折る） |
| `.vg-key-dir` | ツマミの回す向き「↺」「↻」（上のまん中。角に置くとまるみで欠ける） |
| `.vg-key-big`・`.vg-key-small`・`.vg-key-addr` | キーの上の大きい字・やさしい名前・番地（A1 など） |
| `.vg-lock-guide`・`.vg-lock-now`・`.vg-lock-start` | 鍵の案内の箱・いまの説明・「鍵を開ける」 |
| `.vg-lock-bar`・`.vg-lock-bar-fill` | 鍵のあきぐあいのバー（幅はプログラムが変える） |
| `.vg-editor`・`.vg-way`・`.vg-mod-toggle`・`.vg-pick` | えらんだキーの係（3つの入れかた） |
| `.vg-save-device` | 「デバイスに保存 ♡」（いちばん目立つボタン） |
| `.vg-save-file`・`.vg-load-button` | ファイルに保存・読みこむ（見つけやすく） |
| `.vg-toast`・`.vg-undo-button` | 「◯個入りました [元に戻す]」 |

### 5. チートシート（ラフ「2_チートシート_すっきり」）

| クラス | なに |
|---|---|
| `.vg-sheet` | 1レイヤー1枚（印刷で A4 よこ1ページ） |
| `.vg-sheet-scroll` | 幅 959px までの画面で、キーを横にすべらせる箱（印刷と広い画面では、ないのと同じ） |
| `.vg-sheet-header`・`.vg-sheet-title`・`.vg-sheet-meta` | 上の帯（Keyboard・Layer）と日付 |
| `.vg-sheet-key` | キー1個。`--lt`（ななめに分ける）・`--layer`・`--encoder` |
| `.vg-sheet-key-dir` | ツマミの回す向き「↺」「↻」（上のまん中） |
| `.vg-sheet-key-icon`・`.vg-sheet-key-memo`・`.vg-sheet-key-sub` | アイコン・メモ（大きく）・中身（小さく） |
| `.vg-sheet-key-tap`・`.vg-sheet-key-hold` | LT のふたつの顔 |
| `.vg-sheet-key-badge` | レイヤーキーの「L1」バッジ |
| `.vg-sheet-layer-tab` | 右の「レイヤー 0」の札 |
| `.vg-sheet-words` | ことば表 |
| `.vg-sheet-footer` | 下の小さな「Vary Gear」 |
| `.vg-print-hint` | 印刷ボタンの下のひとこと（印刷には出ない） |
| `.vg-sheet-mascot` | ねむるうさぎさんの空き箱 |

### まわり

`.vg-header`・`.vg-logo`・`.vg-nav`・`.vg-lang`・`.vg-theme-toggle`・`.vg-github`・`.vg-footer`・`.vg-doc`（ガイド・規約）・`.vg-draft-banner`・`.vg-dialog`・`.vg-sparkle`（つながったときのきらきら）・`.vg-wordmark`（トップの飾り文字）

### 画像と文字の札

| ファイル・札 | 使っている所 |
|---|---|
| `public/study.webp` | 画面の背景（月夜の部屋） |
| `public/bunny.webp` | `.vg-mascot`・`.vg-sheet-mascot`（ねむるうさぎ） |
| `public/ribbon.svg` | トップの飾り文字の上・道のカード・チートシートの上のリボン |
| `public/pad.svg`・`public/words.svg` | 道のカードの絵（`pad.svg` は、キーをえらぶ前の案内にも） |
| `--vg-script`・`--vg-book` | 飾りの字（筆記体・明朝）。端末に入っている字を使うので、端末によって形が変わる |

画像はどれも同梱。外のサイトからは読まない。

## 印刷

`base.css` の最後の `@media print`。ボタン・メニューは出ません。色は `print-color-adjust: exact` のところだけ出ます。

## ブランチ

- 見た目の作業は `design-2` ブランチで（公開版の `main` から分けたもの）。`main` と合わせるのは、決めた日にまとめて
