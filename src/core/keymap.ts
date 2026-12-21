// SPDX-License-Identifier: GPL-2.0-or-later
// キーボード1台ぶんの「いまの中身」。番号（キーコード）で持つ。
// 画面・.vil・デバイスへの書きこみは、ぜんぶこの形を通る。

import type { KeyboardDef } from './vial-def'

export interface TapDanceEntry { onTap: number; onHold: number; onDoubleTap: number; onTapHold: number; term: number }
export interface ComboEntry { keys: [number, number, number, number]; output: number }
export interface KeyOverrideEntry {
  trigger: number; replacement: number; layers: number
  triggerMods: number; negativeModMask: number; suppressedMods: number; options: number
}
export interface AltRepeatEntry { keycode: number; altKeycode: number; allowedMods: number; options: number }

/** マクロの1動作（.vil の形のまま。中身は画面に出さない） */
export type MacroAction =
  | ['text', string]
  | ['tap' | 'down' | 'up', ...number[]]
  | ['delay', number]

export interface KeyboardState {
  def: KeyboardDef
  viaProtocol: number
  vialProtocol: number
  /** 背番号。64bit なので文字で持つ */
  uid: string
  layers: number
  /** keymap[layer][row][col]。定義にないマスは -1 */
  keymap: number[][][]
  /** encoders[layer][idx] = [左まわし, 右まわし] */
  encoders: [number, number][][]
  layoutOptions: number
  macroCount: number
  macros: MacroAction[][]
  tapDance: TapDanceEntry[]
  combo: ComboEntry[]
  keyOverride: KeyOverrideEntry[]
  altRepeat: AltRepeatEntry[]
  /** QMK設定 qsid → 値（数字の小さい順） */
  settings: Map<number, number>
}

export function cloneState(s: KeyboardState): KeyboardState {
  return {
    ...s,
    keymap: s.keymap.map((l) => l.map((r) => r.slice())),
    encoders: s.encoders.map((l) => l.map((e) => [e[0], e[1]] as [number, number])),
    macros: s.macros.map((m) => m.map((a) => a.slice() as MacroAction)),
    tapDance: s.tapDance.map((t) => ({ ...t })),
    combo: s.combo.map((c) => ({ keys: [...c.keys] as ComboEntry['keys'], output: c.output })),
    keyOverride: s.keyOverride.map((k) => ({ ...k })),
    altRepeat: s.altRepeat.map((a) => ({ ...a })),
    settings: new Map(s.settings),
  }
}

/** キーの場所（画面とメモで使う） */
export type KeySlot =
  | { kind: 'key'; layer: number; row: number; col: number }
  | { kind: 'encoder'; layer: number; idx: number; dir: number }

export function getSlot(s: KeyboardState, slot: KeySlot): number {
  if (slot.kind === 'key') return s.keymap[slot.layer]?.[slot.row]?.[slot.col] ?? -1
  return s.encoders[slot.layer]?.[slot.idx]?.[slot.dir] ?? -1
}

export function setSlot(s: KeyboardState, slot: KeySlot, code: number) {
  if (!Number.isInteger(code) || code < 0 || code > 0xffff) throw new Error('キーコードの範囲外です')
  if (slot.kind === 'key') {
    if (s.keymap[slot.layer]?.[slot.row]?.[slot.col] === undefined) throw new Error('そのキーはありません')
    if (s.keymap[slot.layer][slot.row][slot.col] === -1) throw new Error('そのキーはありません')
    s.keymap[slot.layer][slot.row][slot.col] = code
  } else {
    if (!s.encoders[slot.layer]?.[slot.idx]) throw new Error('そのダイヤルはありません')
    s.encoders[slot.layer][slot.idx][slot.dir === 0 ? 0 : 1] = code
  }
}

export function slotId(slot: KeySlot): string {
  return slot.kind === 'key' ? `k:${slot.layer}:${slot.row}:${slot.col}` : `e:${slot.layer}:${slot.idx}:${slot.dir}`
}

/** 2つの中身のちがい（キーとダイヤルだけ） */
export interface SlotChange { slot: KeySlot; before: number; after: number }

export function diffKeys(a: KeyboardState, b: KeyboardState): SlotChange[] {
  const out: SlotChange[] = []
  for (let l = 0; l < Math.min(a.layers, b.layers); l++) {
    for (let r = 0; r < a.def.rows; r++) {
      for (let c = 0; c < a.def.cols; c++) {
        const x = a.keymap[l]?.[r]?.[c] ?? -1
        const y = b.keymap[l]?.[r]?.[c] ?? -1
        if (x !== y && x !== -1 && y !== -1) out.push({ slot: { kind: 'key', layer: l, row: r, col: c }, before: x, after: y })
      }
    }
    for (let i = 0; i < a.def.encoderCount; i++) {
      for (let d = 0; d < 2; d++) {
        const x = a.encoders[l]?.[i]?.[d]
        const y = b.encoders[l]?.[i]?.[d]
        if (x !== undefined && y !== undefined && x !== y) out.push({ slot: { kind: 'encoder', layer: l, idx: i, dir: d }, before: x, after: y })
      }
    }
  }
  return out
}

/** レイヤーが空っぽか（ぜんぶ KC_NO か KC_TRNS） */
export function isLayerEmpty(s: KeyboardState, layer: number): boolean {
  const empty = (c: number) => c === -1 || c === 0 || c === 1
  for (const row of s.keymap[layer] ?? []) for (const c of row) if (!empty(c)) return false
  for (const e of s.encoders[layer] ?? []) if (!empty(e[0]) || !empty(e[1])) return false
  return true
}
