// SPDX-License-Identifier: GPL-2.0-or-later
// キーボードの地図（KLE = keyboard-layout-editor の形）を読む。
// kle-serial（MIT）・vial-gui の kle_serial.py と同じきまり：ラベルは「そろえ方 a」で並べかえる。

export interface KleKey {
  x: number
  y: number
  w: number
  h: number
  x2: number
  y2: number
  w2: number
  h2: number
  r: number
  rx: number
  ry: number
  decal: boolean
  /** 並べかえたあとのラベル（12か所） */
  labels: (string | null)[]
}

// そろえ方ごとの並べかえ表（kle-serial の labelMap）
const LABEL_MAP: number[][] = [
  [0, 6, 2, 8, 9, 11, 3, 5, 1, 4, 7, 10],
  [1, 7, -1, -1, 9, 11, 4, -1, -1, -1, -1, 10],
  [3, -1, 5, -1, 9, 11, -1, -1, 4, -1, -1, 10],
  [4, -1, -1, -1, 9, 11, -1, -1, -1, -1, -1, 10],
  [0, 6, 2, 8, 10, -1, 3, 5, 1, 4, 7, -1],
  [1, 7, -1, -1, 10, -1, 4, -1, -1, -1, -1, -1],
  [3, -1, 5, -1, 10, -1, -1, -1, 4, -1, -1, -1],
  [4, -1, -1, -1, 10, -1, -1, -1, -1, -1, -1, -1],
]

export class KleError extends Error {}

function num(v: unknown, name: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 1000) throw new KleError(`地図の ${name} がおかしいです`)
  return v
}

export function parseKle(rows: unknown): KleKey[] {
  if (!Array.isArray(rows)) throw new KleError('地図が配列ではありません')
  if (rows.length > 200) throw new KleError('地図が大きすぎます')
  const keys: KleKey[] = []
  const cur = {
    x: 0, y: 0, w: 1, h: 1, x2: 0, y2: 0, w2: 1, h2: 1, r: 0, rx: 0, ry: 0, decal: false, a: 4,
  }
  const cluster = { x: 0, y: 0 }
  for (const row of rows) {
    if (!Array.isArray(row)) continue // 先頭のメタデータなど
    if (row.length > 500) throw new KleError('地図の行が長すぎます')
    for (let k = 0; k < row.length; k++) {
      const item = row[k]
      if (typeof item === 'string') {
        if (item.length > 200) throw new KleError('地図のラベルが長すぎます')
        const parts = item.split('\n')
        const labels: (string | null)[] = new Array(12).fill(null)
        const map = LABEL_MAP[cur.a] ?? LABEL_MAP[4]
        parts.forEach((p, i) => {
          if (p && i < 12 && map[i] >= 0) labels[map[i]] = p
        })
        keys.push({
          x: cur.x, y: cur.y, w: cur.w, h: cur.h, x2: cur.x2, y2: cur.y2,
          w2: cur.w2 || cur.w, h2: cur.h2 || cur.h, r: cur.r, rx: cur.rx, ry: cur.ry, decal: cur.decal, labels,
        })
        cur.x += cur.w
        cur.w = cur.h = 1
        cur.x2 = cur.y2 = 0
        cur.w2 = cur.h2 = 0
        cur.decal = false
      } else if (item && typeof item === 'object') {
        const o = item as Record<string, unknown>
        if (o.r != null) cur.r = num(o.r, 'r')
        if (o.rx != null) {
          cur.rx = cluster.x = num(o.rx, 'rx')
          cur.x = cluster.x
          cur.y = cluster.y
        }
        if (o.ry != null) {
          cur.ry = cluster.y = num(o.ry, 'ry')
          cur.x = cluster.x
          cur.y = cluster.y
        }
        if (o.a != null) cur.a = num(o.a, 'a') | 0
        if (o.x != null) cur.x += num(o.x, 'x')
        if (o.y != null) cur.y += num(o.y, 'y')
        if (o.w != null) cur.w = cur.w2 = num(o.w, 'w')
        if (o.h != null) cur.h = cur.h2 = num(o.h, 'h')
        if (o.x2 != null) cur.x2 = num(o.x2, 'x2')
        if (o.y2 != null) cur.y2 = num(o.y2, 'y2')
        if (o.w2 != null) cur.w2 = num(o.w2, 'w2')
        if (o.h2 != null) cur.h2 = num(o.h2, 'h2')
        if (o.d) cur.decal = true
      }
    }
    cur.y += 1
    cur.x = cur.rx
  }
  return keys
}
