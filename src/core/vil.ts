// SPDX-License-Identifier: GPL-2.0-or-later
// .vil（Vial の保存ファイル）を書く・読む。
// 書くときは Vial 本家（vial-gui save_layout）と1文字ちがわない形にする。
// Vary Gear だけの情報は、いちばん最後の "vary_gear" にだけ入れる（Vial はこの欄を気にしない）。

import { KeycodeCodec } from './keycodes/codec'
import type { KeyboardState, MacroAction } from './keymap'
import { parseJsonKeepingUid, pyDumps, RawNumber } from './pyjson'

export const VIL_MAX_LENGTH = 2 * 1024 * 1024

export interface VaryGearExtra {
  /** レイヤーの名前（Vary Gear だけ） */
  layer_names?: string[]
  /** レイヤーごとの OS（"mac" | "win"） */
  layer_os?: string[]
  /** キーごとのメモ（"k:layer:row:col" → 文字） */
  notes?: Record<string, string>
  /** キーごとのアイコン（"k:layer:row:col" → アイコン名） */
  icons?: Record<string, string>
  /** よく使うアプリ */
  apps?: string[]
  nickname?: string
}

export function codecFor(s: KeyboardState): KeycodeCodec {
  return new KeycodeCodec({
    vialProtocol: s.vialProtocol,
    layers: s.layers,
    macroCount: s.macroCount,
    tapDanceCount: s.tapDance.length,
    customKeycodeCount: s.def.customKeycodes ? s.def.customKeycodes.length : null,
    midi: s.def.midi,
  })
}

function macroToVil(m: MacroAction[], codec: KeycodeCodec): unknown[] {
  return m.map((a) => {
    if (a[0] === 'text' || a[0] === 'delay') return a
    const [kind, ...codes] = a as [string, ...number[]]
    return [kind, ...codes.map((c) => codec.serialize(c))]
  })
}

/** KeyboardState → .vil の文字 */
export function exportVil(s: KeyboardState, extra?: VaryGearExtra): string {
  const codec = codecFor(s)
  const ser = (c: number) => codec.serialize(c)
  const obj: Record<string, unknown> = {
    version: 1,
    uid: new RawNumber(s.uid),
    layout: s.keymap.map((L) => L.map((R) => R.map((c) => (c === -1 ? -1 : ser(c))))),
    encoder_layout: s.encoders.map((L) => L.map((e) => [ser(e[0]), ser(e[1])])),
    layout_options: s.layoutOptions,
    macro: s.macros.map((m) => macroToVil(m, codec)),
    vial_protocol: s.vialProtocol,
    via_protocol: s.viaProtocol,
    tap_dance: s.tapDance.map((t) => [ser(t.onTap), ser(t.onHold), ser(t.onDoubleTap), ser(t.onTapHold), t.term]),
    combo: s.combo.map((c) => [...c.keys.map(ser), ser(c.output)]),
    key_override: s.keyOverride.map((k) => ({
      trigger: ser(k.trigger), replacement: ser(k.replacement), layers: k.layers,
      trigger_mods: k.triggerMods, negative_mod_mask: k.negativeModMask, suppressed_mods: k.suppressedMods, options: k.options,
    })),
    alt_repeat_key: s.altRepeat.map((a) => ({
      keycode: ser(a.keycode), alt_keycode: ser(a.altKeycode), allowed_mods: a.allowedMods, options: a.options,
    })),
    settings: Object.fromEntries([...s.settings.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => [String(k), v])),
  }
  if (extra && Object.keys(extra).length > 0) obj.vary_gear = extra
  return pyDumps(obj)
}

// ---------- 読む ----------

export interface VilProblem {
  /** 何が起きたか（画面に出すことばのキー） */
  code: 'unknown-name' | 'shape' | 'uid-mismatch' | 'protocol'
  where: string
  value?: string
}

export interface VilData {
  uid: string | null
  vialProtocol: number | null
  viaProtocol: number | null
  /** layout[layer][row][col] の名前（または -1） */
  layout: unknown[][][]
  encoderLayout: unknown[][][]
  layoutOptions: number
  raw: Record<string, unknown>
  extra: VaryGearExtra
}

export class VilError extends Error {}

/** 文字 → .vil の中身（まだ番号にはしない） */
export function parseVil(text: string): VilData {
  if (text.length > VIL_MAX_LENGTH) throw new VilError('too-big')
  let raw: unknown
  try {
    raw = parseJsonKeepingUid(text, VIL_MAX_LENGTH)
  } catch {
    throw new VilError('not-json')
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new VilError('not-vil')
  const o = raw as Record<string, unknown>
  if (!Array.isArray(o.layout)) throw new VilError('not-vil')
  const uid = typeof o.uid === 'string' && /^\d{1,20}$/.test(o.uid) ? o.uid : null
  const extra = (o.vary_gear && typeof o.vary_gear === 'object' ? o.vary_gear : {}) as VaryGearExtra
  return {
    uid,
    vialProtocol: typeof o.vial_protocol === 'number' ? o.vial_protocol : null,
    viaProtocol: typeof o.via_protocol === 'number' ? o.via_protocol : null,
    layout: o.layout as unknown[][][],
    encoderLayout: Array.isArray(o.encoder_layout) ? (o.encoder_layout as unknown[][][]) : [],
    layoutOptions: typeof o.layout_options === 'number' ? o.layout_options : -1,
    raw: o,
    extra: sanitizeExtra(extra),
  }
}

export function sanitizeExtra(e: VaryGearExtra): VaryGearExtra {
  const out: VaryGearExtra = {}
  const strs = (v: unknown, n: number, len: number) =>
    Array.isArray(v) ? v.slice(0, n).map((x) => (typeof x === 'string' ? x.slice(0, len) : '')) : undefined
  const dict = (v: unknown, n: number, len: number) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined
    const r: Record<string, string> = {}
    for (const [k, x] of Object.entries(v).slice(0, n)) {
      if (/^[ke]:\d{1,2}:\d{1,2}:\d{1,2}(:h)?$/.test(k) && typeof x === 'string') r[k] = x.slice(0, len)
    }
    return r
  }
  out.layer_names = strs(e.layer_names, 32, 40)
  out.layer_os = strs(e.layer_os, 32, 8)
  out.notes = dict(e.notes, 4096, 200)
  out.icons = dict(e.icons, 4096, 60)
  out.apps = strs(e.apps, 50, 60)
  if (typeof e.nickname === 'string') out.nickname = e.nickname.slice(0, 60)
  for (const k of Object.keys(out) as (keyof VaryGearExtra)[]) if (out[k] === undefined) delete out[k]
  return out
}

/**
 * .vil の割り当てを、いまのキーボードの形に当てはめる。
 * 読めない名前は止めて理由を返す（勝手に KC_NO にしない）。
 * マクロ・タップダンスなどは、ここでは当てはめない（デバイスに書かないので）。
 */
export function applyVilKeys(
  base: KeyboardState,
  vil: VilData,
): { state: KeyboardState; problems: VilProblem[] } {
  const codec = codecFor(base)
  const problems: VilProblem[] = []
  const state: KeyboardState = {
    ...base,
    keymap: base.keymap.map((L) => L.map((R) => R.slice())),
    encoders: base.encoders.map((L) => L.map((e) => [e[0], e[1]] as [number, number])),
  }
  if (vil.uid && vil.uid !== base.uid) problems.push({ code: 'uid-mismatch', where: 'uid', value: vil.uid })
  // 数字の名前（0x...）以外は、そのファイルのプロトコルの名前で読む
  const fileCodec = vil.vialProtocol !== null && vil.vialProtocol !== base.vialProtocol
    ? codecFor({ ...base, vialProtocol: vil.vialProtocol })
    : codec
  const read = (v: unknown, where: string): number | null => {
    if (v === -1) return -1
    if (typeof v !== 'string' && typeof v !== 'number') {
      problems.push({ code: 'shape', where })
      return null
    }
    const n = fileCodec.deserialize(v, true)
    if (n === null) {
      problems.push({ code: 'unknown-name', where, value: String(v).slice(0, 64) })
      return null
    }
    // 古い番号で書かれたファイルは、名前を通していまの番号へ
    if (fileCodec !== codec) {
      const name = fileCodec.serialize(n)
      const m = codec.deserialize(name)
      if (m === null) {
        problems.push({ code: 'unknown-name', where, value: name })
        return null
      }
      return m
    }
    return n
  }
  for (let l = 0; l < Math.min(base.layers, vil.layout.length); l++) {
    const L = vil.layout[l]
    if (!Array.isArray(L)) { problems.push({ code: 'shape', where: `layer ${l}` }); continue }
    for (let r = 0; r < base.def.rows; r++) {
      const R = L[r]
      if (!Array.isArray(R)) continue
      for (let c = 0; c < base.def.cols; c++) {
        if (base.keymap[l][r][c] === -1) continue
        const n = read(R[c], `${l}:${r}:${c}`)
        if (n !== null && n !== -1) state.keymap[l][r][c] = n
      }
    }
  }
  for (let l = 0; l < Math.min(base.layers, vil.encoderLayout.length); l++) {
    const L = vil.encoderLayout[l]
    if (!Array.isArray(L)) continue
    for (let i = 0; i < base.def.encoderCount; i++) {
      const E = L[i]
      if (!Array.isArray(E)) continue
      for (let d = 0; d < 2; d++) {
        const n = read(E[d], `e${l}:${i}:${d}`)
        if (n !== null && n !== -1) state.encoders[l][i][d] = n
      }
    }
  }
  return { state, problems }
}

/** .vil の中にマクロの中身があるか（中身そのものは見ない・出さない） */
export function vilHasMacroContent(vil: VilData): boolean {
  const m = vil.raw.macro
  return Array.isArray(m) && m.some((x) => Array.isArray(x) && x.length > 0)
}

/**
 * .vil だけから KeyboardState をまるごと作る（見学用の子・テスト用）。
 * 読めない名前があれば止める。
 */
export function stateFromVil(def: KeyboardState['def'], vil: VilData): KeyboardState {
  const o = vil.raw
  const vialProtocol = vil.vialProtocol ?? 6
  const layers = vil.layout.length
  const macros = Array.isArray(o.macro) ? (o.macro as unknown[]) : []
  const td = Array.isArray(o.tap_dance) ? (o.tap_dance as unknown[][]) : []
  const base: KeyboardState = {
    def,
    viaProtocol: vil.viaProtocol ?? 9,
    vialProtocol,
    uid: vil.uid ?? '0',
    layers,
    keymap: Array.from({ length: layers }, () =>
      Array.from({ length: def.rows }, (_, r) => Array.from({ length: def.cols }, (_, c) => (def.rowcol.has(`${r},${c}`) ? 0 : -1))),
    ),
    encoders: Array.from({ length: layers }, () => Array.from({ length: def.encoderCount }, () => [0, 0] as [number, number])),
    layoutOptions: vil.layoutOptions,
    macroCount: macros.length,
    macros: [],
    tapDance: td.map(() => ({ onTap: 0, onHold: 0, onDoubleTap: 0, onTapHold: 0, term: 0 })),
    combo: [],
    keyOverride: [],
    altRepeat: [],
    settings: new Map(),
  }
  const codec = codecFor(base)
  const kc = (v: unknown): number => {
    const n = typeof v === 'string' || typeof v === 'number' ? codec.deserialize(v, true) : null
    if (n === null) throw new VilError(`unknown-name:${String(v).slice(0, 40)}`)
    return n
  }
  const num = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? v : 0)
  const { state, problems } = applyVilKeys(base, vil)
  if (problems.some((p) => p.code !== 'uid-mismatch')) throw new VilError(`unknown-name:${problems[0].value ?? problems[0].where}`)
  state.macros = macros.map((m) =>
    (Array.isArray(m) ? m : []).map((a): MacroAction => {
      const arr = a as unknown[]
      if (arr[0] === 'text') return ['text', String(arr[1] ?? '')]
      if (arr[0] === 'delay') return ['delay', num(arr[1])]
      if (arr[0] === 'tap' || arr[0] === 'down' || arr[0] === 'up') return [arr[0], ...arr.slice(1).map(kc)]
      throw new VilError('macro-shape')
    }),
  )
  state.tapDance = td.map((t) => ({ onTap: kc(t[0]), onHold: kc(t[1]), onDoubleTap: kc(t[2]), onTapHold: kc(t[3]), term: num(t[4]) }))
  state.combo = (Array.isArray(o.combo) ? (o.combo as unknown[][]) : []).map((c) => ({
    keys: [kc(c[0]), kc(c[1]), kc(c[2]), kc(c[3])] as [number, number, number, number],
    output: kc(c[4]),
  }))
  state.keyOverride = (Array.isArray(o.key_override) ? (o.key_override as Record<string, unknown>[]) : []).map((k) => ({
    trigger: kc(k.trigger), replacement: kc(k.replacement), layers: num(k.layers),
    triggerMods: num(k.trigger_mods), negativeModMask: num(k.negative_mod_mask), suppressedMods: num(k.suppressed_mods), options: num(k.options),
  }))
  state.altRepeat = (Array.isArray(o.alt_repeat_key) ? (o.alt_repeat_key as Record<string, unknown>[]) : []).map((a) => ({
    keycode: kc(a.keycode), altKeycode: kc(a.alt_keycode), allowedMods: num(a.allowed_mods), options: num(a.options),
  }))
  const st = o.settings && typeof o.settings === 'object' ? (o.settings as Record<string, unknown>) : {}
  for (const [k, v] of Object.entries(st)) if (/^\d+$/.test(k)) state.settings.set(parseInt(k, 10), num(v))
  return state
}
