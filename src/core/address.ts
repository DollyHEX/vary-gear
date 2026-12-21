// SPDX-License-Identifier: GPL-2.0-or-later
// キーの「番地」（A1・B3…）。見た目の行ごとに A・B・C…、左から 1・2・3…。
// ダイヤルは「ダイヤル1の左まわし」＝ Dial1L、「右まわし」＝ Dial1R。

import type { KeySlot } from './keymap'
import type { KeyboardDef } from './vial-def'

export interface AddressMap {
  /** 番地 → 場所（レイヤーなし） */
  byAddress: Map<string, { kind: 'key'; row: number; col: number } | { kind: 'encoder'; idx: number; dir: number }>
  /** "row,col" → 番地 */
  ofKey: Map<string, string>
  /** "idx,dir" → 番地 */
  ofEncoder: Map<string, string>
  /** 見た目の並び（"A1 A2 A3 A4"） */
  lines: string[]
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export function buildAddresses(def: KeyboardDef): AddressMap {
  const byAddress: AddressMap['byAddress'] = new Map()
  const ofKey = new Map<string, string>()
  const ofEncoder = new Map<string, string>()
  // 回転していない前提で、キーのまんなかの y で行を分ける
  const keys = def.keys.map((k) => ({ k, cy: k.kle.y + k.kle.h / 2, cx: k.kle.x + k.kle.w / 2 }))
  keys.sort((a, b) => a.cy - b.cy || a.cx - b.cx)
  const rows: (typeof keys)[] = []
  for (const it of keys) {
    const last = rows[rows.length - 1]
    if (last && Math.abs(last[0].cy - it.cy) < 0.5) last.push(it)
    else rows.push([it])
  }
  const lines: string[] = []
  rows.forEach((row, ri) => {
    row.sort((a, b) => a.cx - b.cx)
    const letter = LETTERS[ri] ?? `R${ri + 1}`
    const names: string[] = []
    row.forEach((it, ci) => {
      const addr = `${letter}${ci + 1}`
      byAddress.set(addr, { kind: 'key', row: it.k.row, col: it.k.col })
      ofKey.set(`${it.k.row},${it.k.col}`, addr)
      names.push(addr)
    })
    lines.push(names.join(' '))
  })
  // ダイヤル：番号順
  const encIdx = [...new Set(def.encoders.map((e) => e.idx))].sort((a, b) => a - b)
  const dialNames: string[] = []
  encIdx.forEach((idx, n) => {
    for (const dir of [0, 1]) {
      const addr = `Dial${n + 1}${dir === 0 ? 'L' : 'R'}`
      byAddress.set(addr, { kind: 'encoder', idx, dir })
      ofEncoder.set(`${idx},${dir}`, addr)
      dialNames.push(addr)
    }
  })
  if (dialNames.length) lines.push(dialNames.join(' '))
  return { byAddress, ofKey, ofEncoder, lines }
}

export function addressOf(map: AddressMap, slot: KeySlot): string {
  if (slot.kind === 'key') return map.ofKey.get(`${slot.row},${slot.col}`) ?? '?'
  return map.ofEncoder.get(`${slot.idx},${slot.dir}`) ?? '?'
}

export function slotOf(map: AddressMap, layer: number, address: string): KeySlot | null {
  const want = address.trim().toUpperCase()
  let a = map.byAddress.get(address.trim())
  if (!a) for (const [k, v] of map.byAddress) if (k.toUpperCase() === want) { a = v; break }
  if (!a) return null
  return a.kind === 'key' ? { kind: 'key', layer, row: a.row, col: a.col } : { kind: 'encoder', layer, idx: a.idx, dir: a.dir }
}

/** ダイヤル番号（見た目の 1・2・3） */
export function dialNumber(def: KeyboardDef, idx: number): number {
  const encIdx = [...new Set(def.encoders.map((e) => e.idx))].sort((a, b) => a - b)
  return encIdx.indexOf(idx) + 1
}
