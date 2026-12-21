// SPDX-License-Identifier: GPL-2.0-or-later
// デバイスに書く係（M5）。書くのは「キー1個」「ダイヤル1個」だけ。
// 書いたら読みなおして、ちゃんと入ったか確かめる。

import type { Transport } from '../transport/transport'
import type { KeyboardState, KeySlot, SlotChange } from './keymap'

export interface WriteResult {
  written: number
  verified: boolean
  /** 読みなおした値が、書いた値とちがったもの（before には読みなおした値が入る） */
  mismatches: SlotChange[]
  /** デバイスに本当に入っている値（after に読みなおした値） */
  actual: SlotChange[]
}

/** 書くとちゅうで止まったとき。sent 個はもう送ってある */
export class PartialWriteError extends Error {
  constructor(readonly sent: number, readonly reason: unknown) {
    super('partial-write')
  }
}

/** 書く前に、ぜんぶの変更を確かめる（1個でもおかしければ、なにも送らない） */
export function checkChanges(s: KeyboardState, changes: SlotChange[]) {
  if (changes.length > 2000) throw new Error('too-many')
  for (const ch of changes) {
    const v = ch.after
    if (!Number.isInteger(v) || v < 0 || v > 0xffff) throw new Error('bad-keycode')
    const { layer } = ch.slot
    if (!Number.isInteger(layer) || layer < 0 || layer >= s.layers) throw new Error('bad-slot')
    if (ch.slot.kind === 'key') {
      const { row, col } = ch.slot
      if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= s.def.rows || col >= s.def.cols) throw new Error('bad-slot')
      if ((s.keymap[layer]?.[row]?.[col] ?? -1) === -1) throw new Error('bad-slot')
    } else {
      const { idx, dir } = ch.slot
      if (!Number.isInteger(idx) || idx < 0 || idx >= s.def.encoderCount || (dir !== 0 && dir !== 1)) throw new Error('bad-slot')
    }
  }
}

/** 1か所を読む（読む命令だけ） */
export async function readSlot(t: Transport, s: KeyboardState, slot: KeySlot): Promise<number> {
  if (slot.kind === 'key') {
    const off = ((slot.layer * s.def.rows + slot.row) * s.def.cols + slot.col) * 2
    const r = await t.request([0x12, off >> 8, off & 0xff, 2])
    return (r[4] << 8) | r[5]
  }
  const r = await t.request([0xfe, 0x03, slot.layer, slot.idx])
  return slot.dir ? (r[2] << 8) | r[3] : (r[0] << 8) | r[1]
}

export async function writeChanges(t: Transport, s: KeyboardState, changes: SlotChange[]): Promise<WriteResult> {
  checkChanges(s, changes)
  let sent = 0
  try {
    await t.withWrite(async () => {
      for (const ch of changes) {
        const v = ch.after
        if (ch.slot.kind === 'key') {
          const { layer, row, col } = ch.slot
          await t.request([0x05, layer, row, col, v >> 8, v & 0xff])
        } else {
          const { layer, idx, dir } = ch.slot
          await t.request([0xfe, 0x04, layer, idx, dir ? 1 : 0, v >> 8, v & 0xff])
        }
        sent++
      }
    })
  } catch (e) {
    throw new PartialWriteError(sent, e)
  }
  // 確かめる（読む命令だけ）。読めなかったら、ぜんぶ送ったあとで止まったのと同じにあつかう
  const mismatches: SlotChange[] = []
  const actual: SlotChange[] = []
  try {
    for (const ch of changes) {
      const now = await readSlot(t, s, ch.slot)
      actual.push({ ...ch, after: now })
      if (now !== ch.after) mismatches.push({ ...ch, before: now })
    }
  } catch (e) {
    throw new PartialWriteError(changes.length, e)
  }
  return { written: changes.length, verified: mismatches.length === 0, mismatches, actual }
}

/** 元に戻すための、逆向きの変更 */
export function reverseChanges(changes: SlotChange[]): SlotChange[] {
  return changes.map((c) => ({ slot: c.slot, before: c.after, after: c.before })).reverse()
}

/** Vial の鍵の状態（0xFE 0x05） */
export interface LockStatus { unlocked: boolean; inProgress: boolean; keys: { row: number; col: number }[] }

export async function readLockStatus(t: Transport): Promise<LockStatus> {
  const r = await t.request([0xfe, 0x05])
  const keys: { row: number; col: number }[] = []
  for (let i = 2; i + 1 < r.length; i += 2) {
    if (r[i] === 0xff || r[i + 1] === 0xff) break
    keys.push({ row: r[i], col: r[i + 1] })
  }
  return { unlocked: r[0] === 1, inProgress: r[1] === 1, keys }
}

/** 押されているキー（0x02 0x03） */
export async function readMatrix(t: Transport, rows: number, cols: number): Promise<Set<string>> {
  const r = await t.request([0x02, 0x03])
  const bytesPerRow = Math.ceil(cols / 8)
  const out = new Set<string>()
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      // 行ごとのバイトは大きい桁が先（VIA と同じ）
      const byteIdx = 2 + row * bytesPerRow + (bytesPerRow - 1 - Math.floor(col / 8))
      if (byteIdx < r.length && (r[byteIdx] >> (col % 8)) & 1) out.add(`${row},${col}`)
    }
  }
  return out
}
