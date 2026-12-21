// SPDX-License-Identifier: GPL-2.0-or-later
// キーの「顔」：キーの上に出す絵（⌘Z）と、やさしい名前（取り消し）。
// 暗号（LGui・LSA・MO(1)）は見せない。マクロの中身も見せない。

import { t, has } from '../i18n'
import { BASIC, comboText, isDangerName, meaningOf, type HostLayout, type KeyMeaning, type Os } from '../core/keycodes/friendly'
import { shortcutFor } from '../core/keycodes/shortcut'
import type { KeycodeCodec } from '../core/keycodes/codec'
import type { KeyboardDef } from '../core/vial-def'

export interface Face {
  /** キーの上の大きい字 */
  big: string
  /** 小さい字（やさしい名前） */
  small: string
  kind: KeyMeaning['kind'] | 'danger'
  tap?: Face
  hold?: Face
  /** レイヤーキーの行き先 */
  layer?: number
  layerAction?: string
  numpad?: boolean
  macroIndex?: number
}

export interface FaceCtx {
  codec: KeycodeCodec
  os: Os
  layout: HostLayout
  layerNames: string[]
  def: KeyboardDef
}

const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳'
export function circled(n: number): string {
  return n >= 1 && n <= 20 ? CIRCLED[n - 1] : String(n)
}

export function layerLabel(ctx: Pick<FaceCtx, 'layerNames'>, n: number): string {
  const name = ctx.layerNames[n]?.trim()
  return name ? name : t('layerKey.layerN', { n })
}

function knName(name: string, os: Os): string | null {
  if (os === 'win' && has(`kn.${name}_win`)) return t(`kn.${name}_win`)
  return BASIC[name]?.named && has(`kn.${name}`) ? t(`kn.${name}`) : null
}

export function faceOfMeaning(m: KeyMeaning, ctx: FaceCtx): Face {
  switch (m.kind) {
    case 'none':
      return { big: '', small: t('kn.KC_NO'), kind: m.kind }
    case 'trns':
      return { big: '▽', small: t('kn.KC_TRNS'), kind: m.kind }
    case 'basic': {
      const big = comboText(m.mods, m.name, ctx.os, ctx.layout)
      const sc = shortcutFor({ mods: m.mods, name: m.name }, ctx.os)
      let small = sc ? t(`sc.${sc.id}`) : ''
      if (!small && m.mods === 0) small = knName(m.name, ctx.os) ?? ''
      const numpad = BASIC[m.name]?.cat === 'numpad'
      if (numpad && !small) small = t('map.numpad')
      const danger = isDangerName(m.name) || BASIC[m.name]?.cat === 'danger'
      return { big: danger ? '⚠' : big, small, kind: danger ? 'danger' : 'basic', numpad }
    }
    case 'layer': {
      const name = layerLabel(ctx, m.layer)
      return {
        big: name,
        small: t(`phrase.${m.action === 'TT' || m.action === 'OSL' || m.action === 'DF' || m.action === 'PDF' ? m.action : m.action}`),
        kind: m.kind, layer: m.layer, layerAction: m.action,
      }
    }
    case 'layer-tap': {
      const tap = faceOfMeaning(m.tap, ctx)
      const hold: Face = { big: layerLabel(ctx, m.layer), small: t('phrase.MO'), kind: 'layer', layer: m.layer, layerAction: 'MO' }
      return { big: tap.big, small: `${t('map.hold')}：${hold.big}`, kind: m.kind, tap, hold, layer: m.layer }
    }
    case 'mod-tap': {
      const tap = faceOfMeaning(m.tap, ctx)
      const mods = comboText(m.mods, 'KC_NO', ctx.os, ctx.layout).replace(/＋?$/, '')
      const hold: Face = { big: mods, small: '', kind: 'basic' }
      return { big: tap.big, small: `${t('map.hold')}：${mods}`, kind: m.kind, tap, hold }
    }
    case 'osm': {
      const mods = comboText(m.mods, 'KC_NO', ctx.os, ctx.layout).replace(/＋?$/, '')
      return { big: mods, small: t('phrase.OSL'), kind: m.kind }
    }
    case 'macro':
      return { big: t('map.macroKey', { n: circled(m.index + 1) }), small: '', kind: m.kind, macroIndex: m.index }
    case 'tapdance':
      return { big: t('map.tapdanceKey', { n: m.index + 1 }), small: '', kind: m.kind }
    case 'user': {
      const c = ctx.def.customKeycodes?.[m.index]
      return { big: c?.name || `USER${m.index}`, small: t('map.userKey'), kind: m.kind }
    }
    case 'special': {
      const n = knName(m.name, ctx.os) ?? (has(`kn.${m.name}`) ? t(`kn.${m.name}`) : null)
      const danger = isDangerName(m.name)
      return { big: danger ? '⚠' : n ?? m.name.replace(/^(KC_|QK_)/, ''), small: danger ? n ?? m.name : '', kind: danger ? 'danger' : 'special' }
    }
    case 'raw':
      return { big: m.name, small: t('map.rawKey', { code: m.name }), kind: m.kind }
  }
}

export function faceOf(code: number, ctx: FaceCtx): Face {
  if (code < 0) return { big: '', small: '', kind: 'none' }
  return faceOfMeaning(meaningOf(code, ctx.codec), ctx)
}
