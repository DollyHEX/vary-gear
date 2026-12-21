// SPDX-License-Identifier: GPL-2.0-or-later
// つながったキーボードから中身を読む（vial-gui の reload と同じ順番）。
// ここは読むだけ。書くのは write.ts（M5）。

import type { Transport } from '../transport/transport'
import { xzDecompress } from './xz'
import { buildDef, DEF_MAX_JSON_LENGTH, type KeyboardDef } from './vial-def'
import type {
  AltRepeatEntry, ComboEntry, KeyboardState, KeyOverrideEntry, MacroAction, TapDanceEntry,
} from './keymap'

export class NotVialError extends Error {}

const DEF_MAX_COMPRESSED = 256 * 1024

const u16be = (d: Uint8Array, o: number) => (d[o] << 8) | d[o + 1]
const u16le = (d: Uint8Array, o: number) => d[o] | (d[o + 1] << 8)
const u32le = (d: Uint8Array, o: number) => (d[o] | (d[o + 1] << 8) | (d[o + 2] << 16) | (d[o + 3] << 24)) >>> 0

/** QMK設定の幅（vial-gui の qmk_settings.json と同じ。書いてないものは1） */
export const SETTING_WIDTH: Record<number, number> = {
  21: 4, 7: 2, 25: 2, 18: 2, 19: 2, 27: 2, 4: 2, 2: 2, 6: 2,
  9: 2, 10: 2, 11: 2, 12: 2, 13: 2, 14: 2, 15: 2, 16: 2, 17: 2,
}
/** vial-gui が知っている qsid（これ以外は読まない・書かない） */
export const KNOWN_QSIDS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27])

export interface ReadProgress { (step: string, ratio: number): void }

export interface Identity { viaProtocol: number; vialProtocol: number; uid: string }

/** プロトコルと背番号だけ聞く（Vial かどうかの見分け） */
export async function readIdentity(t: Transport): Promise<Identity> {
  const via = await t.request([0x01])
  const viaProtocol = u16be(via, 1)
  const v = await t.request([0xfe, 0x00])
  const vialProtocol = u32le(v, 0)
  // Vial でない子は 0xFE に知らんぷり（0xFF が返る・同じものが返る）
  if (v[0] === 0xfe || v[0] === 0xff || vialProtocol === 0 || vialProtocol > 100) {
    throw new NotVialError('not-vial')
  }
  let uid = 0n
  for (let i = 7; i >= 0; i--) uid = (uid << 8n) | BigInt(v[4 + i])
  return { viaProtocol, vialProtocol, uid: uid.toString() }
}

export async function readDefinition(t: Transport): Promise<{ def: KeyboardDef; json: unknown }> {
  const s = await t.request([0xfe, 0x01])
  const size = u32le(s, 0)
  if (size === 0 || size > DEF_MAX_COMPRESSED) throw new Error('定義の大きさがおかしいです')
  const buf = new Uint8Array(size)
  let off = 0
  for (let block = 0; off < size; block++) {
    const r = await t.request([0xfe, 0x02, block & 0xff, (block >> 8) & 0xff, (block >> 16) & 0xff, (block >> 24) & 0xff])
    const n = Math.min(32, size - off)
    buf.set(r.slice(0, n), off)
    off += n
  }
  const raw = xzDecompress(buf, DEF_MAX_JSON_LENGTH)
  const text = new TextDecoder('utf-8', { fatal: true }).decode(raw)
  const json = JSON.parse(text)
  return { def: buildDef(json), json }
}

/** バイト列（区切りの NUL つき）→ マクロごとの動作（vial-gui macro v2 の読み方） */
export function decodeMacros(buf: Uint8Array, count: number, vialProtocol: number): MacroAction[][] {
  const parts: Uint8Array[] = []
  let start = 0
  for (let i = 0; i < buf.length && parts.length < count; i++) {
    if (buf[i] === 0) {
      parts.push(buf.slice(start, i))
      start = i + 1
    }
  }
  while (parts.length < count) parts.push(new Uint8Array(0))
  return parts.map((p) => decodeMacro(p, vialProtocol))
}

function decodeMacro(d: Uint8Array, vialProtocol: number): MacroAction[] {
  const out: MacroAction[] = []
  const pushKey = (kind: 'tap' | 'down' | 'up', kc: number) => {
    const last = out[out.length - 1]
    if (last && last[0] === kind) (last as number[] & string[]).push(kc as never)
    else out.push([kind, kc])
  }
  let i = 0
  while (i < d.length) {
    if (d[i] === 1 && vialProtocol >= 2) {
      const a = d[i + 1]
      if (a === 1 || a === 2 || a === 3) {
        pushKey((['', 'tap', 'down', 'up'] as const)[a] as 'tap', d[i + 2] ?? 0)
        i += 3
      } else if (a === 4) {
        const ms = ((d[i + 2] ?? 1) - 1) + ((d[i + 3] ?? 1) - 1) * 255
        out.push(['delay', ms])
        i += 4
      } else if (a === 5 || a === 6 || a === 7) {
        let kc = u16le(d, i + 2)
        if (kc > 0xff00) kc = (kc & 0xff) << 8
        pushKey((['', '', '', '', '', 'tap', 'down', 'up'] as const)[a] as 'tap', kc)
        i += 4
      } else {
        i += 2
      }
    } else if (d[i] === 1) {
      // 古い形（v1）：1 = tap, 2 = down, 3 = up
      pushKey('tap', d[i + 1] ?? 0)
      i += 2
    } else if (d[i] === 2 || d[i] === 3) {
      pushKey(d[i] === 2 ? 'down' : 'up', d[i + 1] ?? 0)
      i += 2
    } else {
      const ch = String.fromCharCode(d[i])
      const last = out[out.length - 1]
      if (last && last[0] === 'text') last[1] += ch
      else out.push(['text', ch])
      i++
    }
  }
  return out
}

/** ぜんぶ読む */
export async function readKeyboard(t: Transport, progress?: ReadProgress): Promise<{ state: KeyboardState; defJson: unknown }> {
  const p = progress ?? (() => {})
  p('identity', 0)
  const id = await readIdentity(t)
  p('definition', 0.05)
  const { def, json } = await readDefinition(t)

  const lc = await t.request([0x11])
  const layers = lc[1]
  if (layers < 1 || layers > 32) throw new Error('レイヤーの数がおかしいです')

  const mc = await t.request([0x0c])
  const macroCount = mc[1]
  const ms = await t.request([0x0d])
  const macroSize = u16be(ms, 1)

  // QMK設定
  p('settings', 0.15)
  const settings = new Map<number, number>()
  if (id.vialProtocol >= 4) {
    const qsids: number[] = []
    let cur = 0
    for (let guard = 0; cur !== 0xffff && guard < 64; guard++) {
      const r = await t.request([0xfe, 0x09, cur & 0xff, cur >> 8])
      let maxSeen = cur
      let end = false
      for (let x = 0; x + 1 < r.length; x += 2) {
        const q = u16le(r, x)
        if (q === 0xffff) { end = true; break }
        if (q > maxSeen) maxSeen = q
        qsids.push(q)
      }
      cur = end ? 0xffff : maxSeen
      if (!end && maxSeen === cur && r.length === 0) break
    }
    for (const q of [...new Set(qsids)].sort((a, b) => a - b)) {
      if (!KNOWN_QSIDS.has(q)) continue
      const r = await t.request([0xfe, 0x0a, q & 0xff, q >> 8])
      if (r[0] !== 0) continue
      const w = SETTING_WIDTH[q] ?? 1
      let v = 0
      for (let b = w - 1; b >= 0; b--) v = v * 256 + r[1 + b]
      settings.set(q, v)
    }
  }

  // 動く機能の数
  let tdCount = 0, comboCount = 0, koCount = 0, arCount = 0
  if (id.vialProtocol >= 4) {
    const dc = await t.request([0xfe, 0x0d, 0x00])
    tdCount = dc[0]; comboCount = dc[1]; koCount = dc[2]; arCount = dc[3]
  }

  // 割り当て
  p('keymap', 0.25)
  const total = layers * def.rows * def.cols * 2
  const km = new Uint8Array(total)
  for (let off = 0; off < total; off += 28) {
    const sz = Math.min(28, total - off)
    const r = await t.request([0x12, off >> 8, off & 0xff, sz])
    km.set(r.slice(4, 4 + sz), off)
    p('keymap', 0.25 + 0.4 * (off / total))
  }
  const keymap: number[][][] = []
  for (let l = 0; l < layers; l++) {
    const L: number[][] = []
    for (let r = 0; r < def.rows; r++) {
      const R: number[] = []
      for (let c = 0; c < def.cols; c++) {
        const o = ((l * def.rows + r) * def.cols + c) * 2
        R.push(def.rowcol.has(`${r},${c}`) ? u16be(km, o) : -1)
      }
      L.push(R)
    }
    keymap.push(L)
  }

  // ダイヤル
  p('encoders', 0.65)
  const encoders: [number, number][][] = []
  for (let l = 0; l < layers; l++) {
    const L: [number, number][] = []
    for (let i = 0; i < def.encoderCount; i++) {
      const r = await t.request([0xfe, 0x03, l, i])
      L.push([u16be(r, 0), u16be(r, 2)])
    }
    encoders.push(L)
  }

  // レイアウトの選択肢
  let layoutOptions = -1
  if (def.layoutLabels.length > 0) {
    const r = await t.request([0x02, 0x02])
    layoutOptions = ((r[2] << 24) | (r[3] << 16) | (r[4] << 8) | r[5]) >>> 0
  }

  // マクロ（中身は .vil にそのまま残すためだけに読む。画面には出さない）
  p('macros', 0.75)
  const mbuf: number[] = []
  if (macroCount > 0 && macroSize > 0) {
    for (let off = 0; off < macroSize; off += 28) {
      const sz = Math.min(28, macroSize - off)
      const r = await t.request([0x0e, off >> 8, off & 0xff, sz])
      for (const b of r.slice(4, 4 + sz)) mbuf.push(b)
      if (mbuf.filter((b) => b === 0).length > macroCount) break
    }
  }
  const macros = decodeMacros(new Uint8Array(mbuf), macroCount, id.vialProtocol)

  p('dynamic', 0.85)
  const tapDance: TapDanceEntry[] = []
  for (let i = 0; i < tdCount; i++) {
    const r = await t.request([0xfe, 0x0d, 0x01, i])
    if (r[0] !== 0) throw new Error('タップダンスが読めません')
    tapDance.push({ onTap: u16le(r, 1), onHold: u16le(r, 3), onDoubleTap: u16le(r, 5), onTapHold: u16le(r, 7), term: u16le(r, 9) })
  }
  const combo: ComboEntry[] = []
  for (let i = 0; i < comboCount; i++) {
    const r = await t.request([0xfe, 0x0d, 0x03, i])
    if (r[0] !== 0) throw new Error('コンボが読めません')
    combo.push({ keys: [u16le(r, 1), u16le(r, 3), u16le(r, 5), u16le(r, 7)], output: u16le(r, 9) })
  }
  const keyOverride: KeyOverrideEntry[] = []
  for (let i = 0; i < koCount; i++) {
    const r = await t.request([0xfe, 0x0d, 0x05, i])
    if (r[0] !== 0) throw new Error('キーオーバーライドが読めません')
    keyOverride.push({
      trigger: u16le(r, 1), replacement: u16le(r, 3), layers: u16le(r, 5),
      triggerMods: r[7], negativeModMask: r[8], suppressedMods: r[9], options: r[10] & ~0x40 & 0xff,
    })
  }
  const altRepeat: AltRepeatEntry[] = []
  for (let i = 0; i < arCount; i++) {
    const r = await t.request([0xfe, 0x0d, 0x07, i])
    if (r[0] !== 0) throw new Error('alt repeat が読めません')
    altRepeat.push({ keycode: u16le(r, 1), altKeycode: u16le(r, 3), allowedMods: r[5], options: r[6] & 0x0f })
  }
  p('done', 1)

  return {
    defJson: json,
    state: {
      def, viaProtocol: id.viaProtocol, vialProtocol: id.vialProtocol, uid: id.uid, layers,
      keymap, encoders, layoutOptions, macroCount, macros, tapDance, combo, keyOverride, altRepeat, settings,
    },
  }
}
