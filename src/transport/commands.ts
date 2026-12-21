// SPDX-License-Identifier: GPL-2.0-or-later
// 送っていい命令の表。表にない命令は、送る前にエラーで止める。
//
// 1つずつ vial-qmk（dd43959）のソースと照らし合わせた：
//   quantum/via.h  55〜78行（id_get_protocol_version など VIA の命令）
//   quantum/via.h  82〜86行（id_layout_options = 0x02, id_switch_matrix_state = 0x03）
//   quantum/vial.h 37〜62行（vial_get_keyboard_id など Vial の命令、dynamic_vial_* の番号）
// 鍵をあける（M7）：vial_unlock_start = 0x06・vial_unlock_poll = 0x07（vial.h 43〜44行）。
//   使う人が光ったキーを長押ししたときだけ開く、Vial のしくみそのもの。割り当ては変えない。withUnlock の中だけ通す。
// 書く命令（M5 から）：id_dynamic_keymap_set_keycode = 0x05（via.h 59行）、vial_set_encoder = 0x04（vial.h 41行）
//
// 最後まで表に入れないもの：ファームの書きかえ・ブートローダー（0x0B）・EEPROM の全消去（0x0A）・
// 割り当ての全消去（0x06）・マクロを書く（0x0F, 0x10）・まとめて書く（0x13）・ライトの細かい設定・
// Vial の鍵をしめる（0xFE 0x08）・QMK設定を書く（0xFE 0x0B/0x0C）・
// タップダンスなどを書く（0xFE 0x0D の偶数）

export type CommandKind = 'read' | 'write-key' | 'write-encoder' | 'unlock'

export interface CommandRule {
  /** 先頭のバイト（と2バイト目・3バイト目）で見分ける */
  match: number[]
  name: string
  kind: CommandKind
}

export const COMMAND_TABLE: readonly CommandRule[] = [
  { match: [0x01], name: 'VIA の版を聞く', kind: 'read' },
  { match: [0x02, 0x02], name: 'レイアウトの選択肢を聞く', kind: 'read' },
  { match: [0x02, 0x03], name: 'スイッチの状態を聞く（押してえらぶ・キーテスター）', kind: 'read' },
  { match: [0x0c], name: 'マクロの数を聞く', kind: 'read' },
  { match: [0x0d], name: 'マクロの大きさを聞く', kind: 'read' },
  { match: [0x0e], name: 'マクロを読む（中身は画面に出さない）', kind: 'read' },
  { match: [0x11], name: 'レイヤーの数を聞く', kind: 'read' },
  { match: [0x12], name: '割り当てを読む', kind: 'read' },
  { match: [0xfe, 0x00], name: 'Vial の版と背番号を聞く', kind: 'read' },
  { match: [0xfe, 0x01], name: '定義の大きさを聞く', kind: 'read' },
  { match: [0xfe, 0x02], name: '定義を読む', kind: 'read' },
  { match: [0xfe, 0x03], name: 'ダイヤルの割り当てを読む', kind: 'read' },
  { match: [0xfe, 0x05], name: 'Vial の鍵のようすを聞く', kind: 'read' },
  { match: [0xfe, 0x09], name: 'QMK設定の一覧を聞く', kind: 'read' },
  { match: [0xfe, 0x0a], name: 'QMK設定を読む', kind: 'read' },
  { match: [0xfe, 0x0d, 0x00], name: 'タップダンスなどの数を聞く', kind: 'read' },
  { match: [0xfe, 0x0d, 0x01], name: 'タップダンスを読む', kind: 'read' },
  { match: [0xfe, 0x0d, 0x03], name: 'コンボを読む', kind: 'read' },
  { match: [0xfe, 0x0d, 0x05], name: 'キーオーバーライドを読む', kind: 'read' },
  { match: [0xfe, 0x0d, 0x07], name: 'Alt Repeat を読む', kind: 'read' },
  // ---- M7（鍵をあける。長押しは使う人の手で） ----
  { match: [0xfe, 0x06], name: 'Vial の鍵をあけはじめる', kind: 'unlock' },
  { match: [0xfe, 0x07], name: 'Vial の鍵のあきぐあいを聞く', kind: 'unlock' },
  // ---- M5 から（デバイスに保存） ----
  { match: [0x05], name: 'キー1個を書く', kind: 'write-key' },
  { match: [0xfe, 0x04], name: 'ダイヤル1個を書く', kind: 'write-encoder' },
]

export class CommandNotAllowedError extends Error {
  constructor(public readonly bytes: Uint8Array) {
    super(`送っていい命令の表にない命令です（${Array.from(bytes.slice(0, 3)).map((b) => b.toString(16).padStart(2, '0')).join(' ')}）`)
  }
}

export function findRule(data: Uint8Array): CommandRule | null {
  let best: CommandRule | null = null
  for (const r of COMMAND_TABLE) {
    if (r.match.every((b, i) => data[i] === b) && (!best || r.match.length > best.match.length)) best = r
  }
  // 0xFE 0x0D は3バイト目まで合わないとだめ（書く命令の偶数番をまちがって通さない）
  if (best && data[0] === 0xfe && data[1] === 0x0d && best.match.length < 3) return null
  return best
}

/**
 * 送る前の関所。表にない命令・書く命令（許されていないとき）は投げる。
 * allowWrite は「デバイスに保存」を押したときの係だけが true にする。
 */
export function checkCommand(data: Uint8Array, allowWrite: boolean, allowUnlock = false): CommandRule {
  const rule = findRule(data)
  if (!rule) throw new CommandNotAllowedError(data)
  if (rule.kind === 'unlock' && !allowUnlock) throw new CommandNotAllowedError(data)
  if ((rule.kind === 'write-key' || rule.kind === 'write-encoder') && !allowWrite) throw new CommandNotAllowedError(data)
  return rule
}
