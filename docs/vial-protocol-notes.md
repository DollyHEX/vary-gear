# Vial / VIA の通信と .vil の形（照らし合わせメモ）

Vary Gear の 1階（transport）・2階（core）を書くときに、本家と照らし合わせた結果。
本家のソースは GPL-2.0-or-later。Vary Gear も GPL-2.0-or-later なので、表の写しを使ってよい。

## 照らし合わせたもの

| 本家 | 版 | 見たところ |
|---|---|---|
| vial-qmk | `dd43959ae5c08d8a28d38a1acf7b04e86b14a344`（2026-07-26） | `quantum/via.h` 55〜78行（VIAの命令番号）、`quantum/vial.h` 25〜62行（Vialの命令番号・プロトコル6） |
| vial-gui | `main`（2026-12-21 に GitHub で読んだ） | `keycodes/keycodes.py`・`keycodes_v5.py`・`keycodes_v6.py`・`protocol/keyboard_comm.py`・`macro.py`・`macro/macro_action.py`・`dynamic.py`・`base_protocol.py`・`tap_dance.py`・`key_override.py`・`alt_repeat_key.py`・`editor/qmk_settings.py`・`resources/base/qmk_settings.json` |

## 1通のやりとり

- Raw HID：usage page `0xFF60`／usage `0x61`。32バイト送って32バイト受ける。WebHID では `sendReport(0, 32バイト)`。
- 数字の並び：VIAの命令はビッグエンディアン（`>`）、Vialの `0xFE` の中身はリトルエンディアン（`<`）が多い。

## 読む流れ（vial-gui の reload の順）

1. `0x01` → 返事[1:3] ビッグエンディアン = VIAプロトコル（KB16 は 9）
2. `0xFE 0x00` → 返事[0:4] LE = Vialプロトコル（6）、[4:12] LE uint64 = 背番号（uid）
3. `0xFE 0x01` → 返事[0:4] LE = 定義の大きさ
4. `0xFE 0x02 <block:uint32 LE>` を大きさぶん → つないで XZ 解凍 → JSON
5. `0x11` → 返事[1] = レイヤー数
6. `0x0C` → [1] = マクロの数、`0x0D` → [1:3] BE = マクロのメモリ
7. （ライト vialrgb：`0x08 0x40` など。Vary Gear は今回読まない）
8. QMK設定（プロトコル4以上）：`0xFE 0x09 <cur:uint16 LE>` を `0xFFFF` が来るまで → qsid の一覧。`0xFE 0x0A <qsid:uint16 LE>` → [0]==0 なら [1:] が値
9. `0xFE 0x0D 0x00` → [0] タップダンス数、[1] コンボ数、[2] キーオーバーライド数、[3] alt repeat 数、最後のバイトは機能の印
10. 割り当て：`0x12 <offset:uint16 BE> <size:uint8>`（size は 28 まで）→ 返事[4:4+size]。全体 = レイヤー×行×列×2 バイト、各キーは uint16 BE
11. ダイヤル：`0xFE 0x03 <layer> <idx>` → [0:2] BE = 方向0、[2:4] BE = 方向1
12. レイアウトの選択肢（定義に labels があるときだけ）：`0x02 0x02` → [2:6] BE
13. マクロ本体：`0x0E <offset:uint16 BE> <size>` を 28 ずつ。NUL の数がマクロ数をこえたら止める
14. タップダンス：`0xFE 0x0D 0x01 <idx>` → [0]==0、[1:11] `<HHHHH`
15. コンボ：`0xFE 0x0D 0x03 <idx>` → `<HHHHH`（入力4つ＋出力）
16. キーオーバーライド：`0xFE 0x0D 0x05 <idx>` → `<HHHBBBB`
17. alt repeat：`0xFE 0x0D 0x07 <idx>` → `<HHBB`

## 書く命令（M5 から表に入れるもの）

- キー1個：`0x05 <layer> <row> <col> <keycode:uint16 BE>`
- ダイヤル1個：`0xFE 0x04 <layer> <idx> <dir> <keycode:uint16 BE>`
- Vial は「1個変えたら、その場で保存」する作り（EEPROMにすぐ入る）

## .vil の形（vial-gui `save_layout`）

順番：`version`(1) / `uid` / `layout` / `encoder_layout` / `layout_options` / `macro` / `vial_protocol` / `via_protocol` / `tap_dance` / `combo` / `key_override` / `alt_repeat_key` / `settings`

- `layout[layer][row][col]`：定義にないマス（KLE にない行列）は `-1`（数字）
- `encoder_layout[layer][idx] = [方向0, 方向1]`
- `layout_options`：labels がなければ `-1`
- `macro`：マクロごとに行動の配列。`["text", "文字"]`／`["tap", "KC_A", ...]`／`["down", ...]`／`["up", ...]`／`["delay", ms]`
- `tap_dance`：`[on_tap, on_hold, on_double_tap, on_tap_hold, tapping_term]`
- `combo`：`[k1, k2, k3, k4, output]`
- `key_override`：`{trigger, replacement, layers, trigger_mods, negative_mod_mask, suppressed_mods, options}`（options は bit6 を落とす）
- `alt_repeat_key`：`{keycode, alt_keycode, allowed_mods, options}`（options は bit0〜3）
- `settings`：`{"qsid": 値}`。vial-gui の qmk_settings.json にある qsid だけ（1〜7, 9〜27。8 は表にあるが KB16 は持っていない）。幅は表の `width`（なければ1）
- Python の `json.dumps` そのまま（区切り `", "`・`": "`、日本語は `\uXXXX`）
- **uid は 64bit の数字のまま書かれる** → JavaScript の `JSON.parse` だと化ける。Vary Gear は自前で「文字として」読む

## キーコード → 名前（`Keycode.serialize`）

- プロトコル6は `keycodes_v6`、それ以外は `keycodes_v5` の表
- `(code & 0xFF00)` が「中に kc をとる種類」（`LSFT(kc)`・`LT3(kc)` など）なら `外(中)`、ちがえば表から名前。どちらも見つからなければ `hex(code)`（例 `0x7e05`）
- 名前の表に入るのは：特別（KC_NO, KC_TRNS）・基本・シフト記号・ISO/JIS・レイヤー（レイヤー数ぶん：MO/DF/PDF/TG/TT/OSL/TO、LT は16まで、4レイヤー以上で FN_MO13/23、QK_LAYER_LOCK）・リセット系・修飾・量子・ライト・メディア・タップダンス（数ぶん）・マクロ（数ぶん＋DYN_*）・USER（customKeycodes があればその数、なければ16）・TD(0..255)・MIDI（定義に midi があるときだけ）
- 同じ番号に名前が2つあるときは、**あとから入れたほう** が勝つ（リストの順）
