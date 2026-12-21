// SPDX-License-Identifier: GPL-2.0-or-later
// キーボードの定義（vial.json）を、画面と .vil で使える形にまとめる。
// vial-gui の keyboard_comm.py（load_layout）と同じきまりで、行列・ダイヤルを拾う。

import { parseKle, type KleKey } from './kle'

export interface DefKey {
  kind: 'key'
  row: number
  col: number
  kle: KleKey
  /** レイアウトの選択肢（ラベル8 "番号,選んだもの"）。なければ null */
  option: [number, number] | null
}

export interface DefEncoder {
  kind: 'encoder'
  idx: number
  /** 0 = 左まわし（反時計）、1 = 右まわし（時計） */
  dir: number
  kle: KleKey
  option: [number, number] | null
}

export interface CustomKeycode {
  name: string
  title: string
  shortName: string
}

export interface KeyboardDef {
  name: string
  vendorId: number
  productId: number
  rows: number
  cols: number
  keys: DefKey[]
  encoders: DefEncoder[]
  /** ダイヤルの数（idx の最大 + 1） */
  encoderCount: number
  /** レイアウトの選択肢のラベル（なければ空） */
  layoutLabels: unknown[]
  customKeycodes: CustomKeycode[] | null
  lighting: string | null
  midi: string | null
  /** 定義にある (row,col) の組 */
  rowcol: Set<string>
}

export class DefError extends Error {}

export const DEF_MAX_JSON_LENGTH = 512 * 1024

function hexOrNum(v: unknown): number {
  if (typeof v === 'number' && Number.isInteger(v)) return v
  if (typeof v === 'string' && /^0x[0-9a-fA-F]{1,4}$/.test(v)) return parseInt(v, 16)
  if (typeof v === 'string' && /^[0-9]{1,5}$/.test(v)) return parseInt(v, 10)
  return 0
}

function parseOption(label: string | null): [number, number] | null {
  if (!label) return null
  const m = /^(\d+),(\d+)$/.exec(label.trim())
  return m ? [parseInt(m[1], 10), parseInt(m[2], 10)] : null
}

function str(v: unknown, max = 200): string {
  return typeof v === 'string' ? v.slice(0, max) : ''
}

export function rcKey(row: number, col: number) {
  return `${row},${col}`
}

/** vial.json（JSON.parse したもの）→ KeyboardDef */
export function buildDef(json: unknown): KeyboardDef {
  if (!json || typeof json !== 'object') throw new DefError('定義が読めません')
  const j = json as Record<string, unknown>
  const matrix = j.matrix as Record<string, unknown> | undefined
  const rows = Number(matrix?.rows)
  const cols = Number(matrix?.cols)
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || cols < 1 || rows > 64 || cols > 64) {
    throw new DefError('定義の行・列の数がおかしいです')
  }
  const layouts = j.layouts as Record<string, unknown> | undefined
  if (!layouts || !Array.isArray(layouts.keymap)) throw new DefError('定義に地図がありません')
  const kle = parseKle(layouts.keymap)

  const keys: DefKey[] = []
  const encoders: DefEncoder[] = []
  const rowcol = new Set<string>()
  for (const k of kle) {
    if (k.decal) continue
    const l0 = k.labels[0]
    if (k.labels[4] === 'e') {
      const m = l0 ? /^(\d+),(\d+)$/.exec(l0.trim()) : null
      if (!m) continue
      const idx = parseInt(m[1], 10)
      const dir = parseInt(m[2], 10)
      if (idx > 63 || dir > 1) throw new DefError('ダイヤルの番号がおかしいです')
      encoders.push({ kind: 'encoder', idx, dir, kle: k, option: parseOption(k.labels[8]) })
      continue
    }
    if (l0 && l0.includes(',')) {
      const m = /^(\d+),(\d+)$/.exec(l0.trim())
      if (!m) continue
      const row = parseInt(m[1], 10)
      const col = parseInt(m[2], 10)
      if (row >= rows || col >= cols) throw new DefError('定義のキーが行列の外にあります')
      keys.push({ kind: 'key', row, col, kle: k, option: parseOption(k.labels[8]) })
      rowcol.add(rcKey(row, col))
    }
  }
  const encoderCount = encoders.reduce((m, e) => Math.max(m, e.idx + 1), 0)

  let customKeycodes: CustomKeycode[] | null = null
  if (Array.isArray(j.customKeycodes)) {
    customKeycodes = (j.customKeycodes as unknown[]).slice(0, 64).map((c) => {
      const o = (c ?? {}) as Record<string, unknown>
      return { name: str(o.name), title: str(o.title), shortName: str(o.shortName, 40) }
    })
  }
  const vial = (j.vial ?? {}) as Record<string, unknown>
  return {
    name: str(j.name, 100) || 'Keyboard',
    vendorId: hexOrNum(j.vendorId),
    productId: hexOrNum(j.productId),
    rows,
    cols,
    keys,
    encoders,
    encoderCount,
    layoutLabels: Array.isArray(layouts.labels) ? (layouts.labels as unknown[]) : [],
    customKeycodes,
    lighting: typeof j.lighting === 'string' ? j.lighting : null,
    midi: typeof vial.midi === 'string' ? vial.midi : null,
    rowcol,
  }
}

/** レイアウトの選択肢で、いま見せるキーかどうか（vial-gui と同じ考え方） */
export function visibleWithOptions(option: [number, number] | null, def: KeyboardDef, layoutOptions: number): boolean {
  if (!option || def.layoutLabels.length === 0 || layoutOptions < 0) return true
  const [idx, choice] = option
  // 選択肢ごとのビット幅（2択なら1ビット、それ以上は必要なだけ）を、うしろから詰める
  const widths = def.layoutLabels.map((l) => (typeof l === 'string' ? 1 : Math.max(1, Math.ceil(Math.log2(Array.isArray(l) ? l.length - 1 : 2)))))
  let shift = 0
  for (let i = widths.length - 1; i > idx; i--) shift += widths[i]
  const value = (layoutOptions >> shift) & ((1 << widths[idx]) - 1)
  return value === choice
}
