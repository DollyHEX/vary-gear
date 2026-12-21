// SPDX-License-Identifier: GPL-2.0-or-later
// キーボードの絵（KLE の地図から）。キーの上は「絵」（⌘⌥⇧⌃）とやさしい名前。
import type { CSSProperties, ReactNode } from 'react'
import type { KeyboardDef } from '../../core/vial-def'
import { visibleWithOptions } from '../../core/vial-def'
import type { KleKey } from '../../core/kle'
import type { KeySlot } from '../../core/keymap'
import { slotId } from '../../core/keymap'

export interface Box {
  slot: KeySlot
  kle: KleKey
}

/** レイヤーの中の、絵にするキーとダイヤル */
export function boxesFor(def: KeyboardDef, layer: number, layoutOptions: number): Box[] {
  const out: Box[] = []
  for (const k of def.keys) {
    if (!visibleWithOptions(k.option, def, layoutOptions)) continue
    out.push({ slot: { kind: 'key', layer, row: k.row, col: k.col }, kle: k.kle })
  }
  for (const e of def.encoders) {
    if (!visibleWithOptions(e.option, def, layoutOptions)) continue
    out.push({ slot: { kind: 'encoder', layer, idx: e.idx, dir: e.dir }, kle: e.kle })
  }
  return out
}

export function boardSize(boxes: Box[]) {
  let w = 0, h = 0
  for (const b of boxes) {
    w = Math.max(w, b.kle.x + b.kle.w)
    h = Math.max(h, b.kle.y + b.kle.h)
  }
  return { w, h }
}

export function boxStyle(k: KleKey, unit: number, gap: number): CSSProperties {
  const st: CSSProperties = {
    left: k.x * unit + gap / 2,
    top: k.y * unit + gap / 2,
    width: k.w * unit - gap,
    height: k.h * unit - gap,
  }
  if (k.r) {
    st.transform = `rotate(${k.r}deg)`
    st.transformOrigin = `${(k.rx - k.x) * unit - gap / 2}px ${(k.ry - k.y) * unit - gap / 2}px`
  }
  return st
}

export interface KeyboardViewProps {
  def: KeyboardDef
  layer: number
  layoutOptions: number
  unit?: number
  gap?: number
  className?: string
  renderKey: (b: Box) => ReactNode
  keyClass?: (b: Box) => string
  keyLabel?: (b: Box) => string
  onSelect?: (slot: KeySlot) => void
  selected?: KeySlot | null
}

export function KeyboardView(p: KeyboardViewProps) {
  const unit = p.unit ?? 64
  const gap = p.gap ?? 6
  const boxes = boxesFor(p.def, p.layer, p.layoutOptions)
  const size = boardSize(boxes)
  const sel = p.selected ? slotId({ ...p.selected, layer: p.layer }) : null
  return (
    <div className={`vg-keyboard ${p.className ?? ''}`} style={{ width: size.w * unit, height: size.h * unit }} role="group">
      {boxes.map((b) => {
        const id = slotId(b.slot)
        const cls = ['vg-key', b.slot.kind === 'encoder' ? 'vg-key--encoder' : '', id === sel ? 'vg-key--selected' : '', p.keyClass?.(b) ?? '']
        return (
          <button
            key={id}
            type="button"
            className={cls.filter(Boolean).join(' ')}
            style={boxStyle(b.kle, unit, gap)}
            onClick={() => p.onSelect?.(b.slot)}
            aria-pressed={id === sel}
            aria-label={p.keyLabel?.(b)}
            data-slot={id}
          >
            {p.renderKey(b)}
          </button>
        )
      })}
    </div>
  )
}
