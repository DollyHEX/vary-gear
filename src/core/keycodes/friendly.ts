// SPDX-License-Identifier: GPL-2.0-or-later
// キーコードを「人のことば」で見せるための表と係。
// 画面に出すことば（名前）は i18n の辞書から引く。ここでは「辞書のキー」と「絵（記号）」だけ持つ。

import type { KeycodeCodec } from './codec'

export type Os = 'mac' | 'win'
export type HostLayout = 'jis' | 'us'

/** 修飾キーのビット（QMK と同じ） */
export const MOD = { CTRL: 1, SHIFT: 2, ALT: 4, GUI: 8, RIGHT: 0x10 } as const

export type KeyCategory =
  | 'letter' | 'number' | 'symbol' | 'edit' | 'nav' | 'func' | 'numpad' | 'mod' | 'media' | 'mouse'
  | 'jp' | 'layer' | 'special' | 'macro' | 'light' | 'device' | 'danger' | 'other'

export interface BasicInfo {
  /** キーの上の絵（US 配列） */
  sym: string
  /** JIS 配列のときの絵（ちがうときだけ） */
  jis?: string
  cat: KeyCategory
  /** やさしい名前が辞書にあるとき：i18n キー kn.<name> */
  named?: boolean
}

const B = (sym: string, cat: KeyCategory, named = false, jis?: string): BasicInfo => ({ sym, cat, named, jis })

/** ふつうのキー（.vil の名前 → 絵・なかま） */
export const BASIC: Record<string, BasicInfo> = {
  KC_NO: B('', 'special', true),
  KC_TRNS: B('▽', 'special', true),
  KC_ENTER: B('⏎', 'edit', true),
  KC_ESCAPE: B('esc', 'edit', true),
  KC_BSPACE: B('⌫', 'edit', true),
  KC_TAB: B('⇥', 'edit', true),
  KC_SPACE: B('␣', 'edit', true),
  KC_DELETE: B('⌦', 'edit', true),
  KC_INSERT: B('ins', 'edit', true),
  KC_CAPSLOCK: B('⇪', 'edit', true),
  KC_MINUS: B('-', 'symbol', false),
  KC_EQUAL: B('=', 'symbol', false, '^'),
  KC_LBRACKET: B('[', 'symbol', false, '@'),
  KC_RBRACKET: B(']', 'symbol', false, '['),
  KC_BSLASH: B('\\', 'symbol', false, ']'),
  KC_NONUS_HASH: B('#', 'symbol', false, ']'),
  KC_SCOLON: B(';', 'symbol'),
  KC_QUOTE: B("'", 'symbol', false, ':'),
  KC_GRAVE: B('`', 'symbol', true, '半/全'),
  KC_COMMA: B(',', 'symbol'),
  KC_DOT: B('.', 'symbol'),
  KC_SLASH: B('/', 'symbol'),
  KC_NONUS_BSLASH: B('\\', 'symbol'),
  KC_RO: B('\\', 'jp', true, 'ろ'),
  KC_JYEN: B('¥', 'jp', true),
  KC_KANA: B('かな', 'jp', true),
  KC_HENK: B('変換', 'jp', true),
  KC_MHEN: B('無変換', 'jp', true),
  KC_LANG1: B('かな', 'jp', true),
  KC_LANG2: B('英数', 'jp', true),
  KC_HOME: B('↖', 'nav', true),
  KC_END: B('↘', 'nav', true),
  KC_PGUP: B('⇞', 'nav', true),
  KC_PGDOWN: B('⇟', 'nav', true),
  KC_LEFT: B('←', 'nav', true),
  KC_RIGHT: B('→', 'nav', true),
  KC_UP: B('↑', 'nav', true),
  KC_DOWN: B('↓', 'nav', true),
  KC_PSCREEN: B('PrtSc', 'func', true),
  KC_SCROLLLOCK: B('ScrLk', 'func', true),
  KC_PAUSE: B('Pause', 'func', true),
  KC_APPLICATION: B('☰', 'func', true),
  KC_NUMLOCK: B('Num', 'numpad', true),
  KC_KP_SLASH: B('/', 'numpad'),
  KC_KP_ASTERISK: B('*', 'numpad'),
  KC_KP_MINUS: B('-', 'numpad'),
  KC_KP_PLUS: B('+', 'numpad'),
  KC_KP_ENTER: B('⏎', 'numpad'),
  KC_KP_DOT: B('.', 'numpad'),
  KC_KP_EQUAL: B('=', 'numpad'),
  KC_KP_COMMA: B(',', 'numpad'),
  KC_LCTRL: B('⌃', 'mod', true),
  KC_LSHIFT: B('⇧', 'mod', true),
  KC_LALT: B('⌥', 'mod', true),
  KC_LGUI: B('⌘', 'mod', true),
  KC_RCTRL: B('⌃', 'mod', true),
  KC_RSHIFT: B('⇧', 'mod', true),
  KC_RALT: B('⌥', 'mod', true),
  KC_RGUI: B('⌘', 'mod', true),
  KC_MUTE: B('🔇', 'media', true),
  KC_VOLU: B('🔊', 'media', true),
  KC_VOLD: B('🔉', 'media', true),
  KC_MNXT: B('⏭', 'media', true),
  KC_MPRV: B('⏮', 'media', true),
  KC_MSTP: B('⏹', 'media', true),
  KC_MPLY: B('⏯', 'media', true),
  KC_MFFD: B('⏩', 'media', true),
  KC_MRWD: B('⏪', 'media', true),
  KC_EJCT: B('⏏', 'media', true),
  KC_BRIU: B('☀+', 'media', true),
  KC_BRID: B('☀−', 'media', true),
  KC_CALC: B('🖩', 'media', true),
  KC_MAIL: B('✉', 'media', true),
  KC_MYCM: B('💻', 'media', true),
  KC_WSCH: B('🔍', 'media', true),
  KC_WHOM: B('⌂', 'media', true),
  KC_WBAK: B('◀', 'media', true),
  KC_WFWD: B('▶', 'media', true),
  KC_WREF: B('⟳', 'media', true),
  KC_MS_U: B('↑', 'mouse', true),
  KC_MS_D: B('↓', 'mouse', true),
  KC_MS_L: B('←', 'mouse', true),
  KC_MS_R: B('→', 'mouse', true),
  KC_BTN1: B('L', 'mouse', true),
  KC_BTN2: B('R', 'mouse', true),
  KC_BTN3: B('M', 'mouse', true),
  KC_BTN4: B('4', 'mouse', true),
  KC_BTN5: B('5', 'mouse', true),
  KC_WH_U: B('⇡', 'mouse', true),
  KC_WH_D: B('⇣', 'mouse', true),
  KC_WH_L: B('⇠', 'mouse', true),
  KC_WH_R: B('⇢', 'mouse', true),
  QK_BOOT: B('⚠', 'danger', true),
  QK_CLEAR_EEPROM: B('⚠', 'danger', true),
  QK_REBOOT: B('⟲', 'danger', true),
  QK_LAYER_LOCK: B('🔒', 'layer', true),
  QK_REPEAT_KEY: B('↻', 'special', true),
  QK_CAPS_WORD_TOGGLE: B('Aa', 'special', true),
  KC_GESC: B('esc`', 'special', true),
  FN_MO13: B('Fn1', 'layer', true),
  FN_MO23: B('Fn2', 'layer', true),
}
for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') BASIC[`KC_${c}`] = B(c, 'letter')
for (const d of '1234567890') BASIC[`KC_${d}`] = B(d, 'number')
for (let i = 1; i <= 9; i++) BASIC[`KC_KP_${i}`] = B(String(i), 'numpad')
BASIC.KC_KP_0 = B('0', 'numpad')
for (let i = 1; i <= 24; i++) BASIC[`KC_F${i}`] = B(`F${i}`, 'func')

/** シフト記号（US 配列で ⇧ を押した文字） */
export const SHIFTED_US: Record<string, string> = {
  KC_1: '!', KC_2: '@', KC_3: '#', KC_4: '$', KC_5: '%', KC_6: '^', KC_7: '&', KC_8: '*', KC_9: '(', KC_0: ')',
  KC_MINUS: '_', KC_EQUAL: '+', KC_LBRACKET: '{', KC_RBRACKET: '}', KC_BSLASH: '|', KC_SCOLON: ':', KC_QUOTE: '"',
  KC_GRAVE: '~', KC_COMMA: '<', KC_DOT: '>', KC_SLASH: '?',
}
/** JIS 配列で ⇧ を押した文字 */
export const SHIFTED_JIS: Record<string, string> = {
  KC_1: '!', KC_2: '"', KC_3: '#', KC_4: '$', KC_5: '%', KC_6: '&', KC_7: "'", KC_8: '(', KC_9: ')', KC_0: '',
  KC_MINUS: '=', KC_EQUAL: '~', KC_LBRACKET: '`', KC_RBRACKET: '{', KC_BSLASH: '}', KC_NONUS_HASH: '}', KC_SCOLON: '+', KC_QUOTE: '*',
  KC_COMMA: '<', KC_DOT: '>', KC_SLASH: '?', KC_RO: '_', KC_JYEN: '|',
}

/** 修飾の絵（Mac は ⌃⌥⇧⌘ の順） */
export function modSymbols(mods: number, os: Os): string[] {
  const out: string[] = []
  if (os === 'mac') {
    if (mods & MOD.CTRL) out.push('⌃')
    if (mods & MOD.ALT) out.push('⌥')
    if (mods & MOD.SHIFT) out.push('⇧')
    if (mods & MOD.GUI) out.push('⌘')
  } else {
    if (mods & MOD.CTRL) out.push('Ctrl')
    if (mods & MOD.ALT) out.push('Alt')
    if (mods & MOD.SHIFT) out.push('Shift')
    if (mods & MOD.GUI) out.push('Win')
  }
  return out
}

/** OS に合わせた修飾キー1つの絵（KC_LGUI など） */
export function modKeySymbol(name: string, os: Os): string | null {
  const m: Record<string, number> = {
    KC_LCTRL: MOD.CTRL, KC_RCTRL: MOD.CTRL, KC_LSHIFT: MOD.SHIFT, KC_RSHIFT: MOD.SHIFT,
    KC_LALT: MOD.ALT, KC_RALT: MOD.ALT, KC_LGUI: MOD.GUI, KC_RGUI: MOD.GUI,
  }
  return m[name] ? modSymbols(m[name], os)[0] : null
}

export function keySymbol(name: string, layout: HostLayout): string {
  const b = BASIC[name]
  if (!b) return name.replace(/^KC_/, '')
  return layout === 'jis' && b.jis ? b.jis : b.sym
}

export type LayerAction = 'MO' | 'TG' | 'TO' | 'TT' | 'OSL' | 'DF' | 'PDF'

/** キー1つの「なかみ」の説明 */
export type KeyMeaning =
  | { kind: 'none' }
  | { kind: 'trns' }
  | { kind: 'basic'; name: string; mods: number }
  | { kind: 'layer'; action: LayerAction; layer: number }
  | { kind: 'layer-tap'; layer: number; tap: KeyMeaning }
  | { kind: 'mod-tap'; mods: number; tap: KeyMeaning }
  | { kind: 'osm'; mods: number }
  | { kind: 'macro'; index: number }
  | { kind: 'tapdance'; index: number }
  | { kind: 'user'; index: number }
  | { kind: 'special'; name: string }
  | { kind: 'raw'; code: number; name: string }

const MOD_NAME_BITS: Record<string, number> = {
  LCTL: MOD.CTRL, LSFT: MOD.SHIFT, LALT: MOD.ALT, LGUI: MOD.GUI,
  RCTL: MOD.CTRL | MOD.RIGHT, RSFT: MOD.SHIFT | MOD.RIGHT, RALT: MOD.ALT | MOD.RIGHT, RGUI: MOD.GUI | MOD.RIGHT,
  C_S: MOD.CTRL | MOD.SHIFT, LCA: MOD.CTRL | MOD.ALT, LSA: MOD.SHIFT | MOD.ALT, LCG: MOD.CTRL | MOD.GUI,
  LSG: MOD.SHIFT | MOD.GUI, LAG: MOD.ALT | MOD.GUI, MEH: MOD.CTRL | MOD.SHIFT | MOD.ALT, HYPR: 0x0f,
  LCAG: MOD.CTRL | MOD.ALT | MOD.GUI, RCG: MOD.CTRL | MOD.GUI | MOD.RIGHT, RCAG: MOD.CTRL | MOD.ALT | MOD.GUI | MOD.RIGHT,
  SGUI: MOD.SHIFT | MOD.GUI, ALL: 0x0f, RSA: MOD.SHIFT | MOD.ALT | MOD.RIGHT, RCS: MOD.CTRL | MOD.SHIFT | MOD.RIGHT,
}

/** .vil の名前 → なかみ（v5/v6 どちらも名前は同じなので、名前から読む） */
export function meaningOfName(name: string): KeyMeaning {
  if (name === 'KC_NO') return { kind: 'none' }
  if (name === 'KC_TRNS') return { kind: 'trns' }
  let m = /^(MO|TG|TO|TT|OSL|DF|PDF)\((\d+)\)$/.exec(name)
  if (m) return { kind: 'layer', action: m[1] as LayerAction, layer: parseInt(m[2], 10) }
  m = /^LT(\d+)\((.+)\)$/.exec(name)
  if (m) return { kind: 'layer-tap', layer: parseInt(m[1], 10), tap: meaningOfName(m[2]) }
  m = /^([A-Z_]+)_T\((.+)\)$/.exec(name)
  if (m && MOD_NAME_BITS[m[1]] !== undefined) return { kind: 'mod-tap', mods: MOD_NAME_BITS[m[1]], tap: meaningOfName(m[2]) }
  m = /^OSM\((.+)\)$/.exec(name)
  if (m) {
    let mods = 0
    for (const part of m[1].split('|')) {
      const p = part.replace('MOD_', '')
      if (p === 'MEH') mods |= 7
      else if (p === 'HYPR') mods |= 0x0f
      else mods |= MOD_NAME_BITS[p] ?? 0
    }
    return { kind: 'osm', mods }
  }
  m = /^M(\d+)$/.exec(name)
  if (m) return { kind: 'macro', index: parseInt(m[1], 10) }
  m = /^TD\((\d+)\)$/.exec(name)
  if (m) return { kind: 'tapdance', index: parseInt(m[1], 10) }
  m = /^USER(\d+)$/.exec(name)
  if (m) return { kind: 'user', index: parseInt(m[1], 10) }
  // 外(中) の修飾つき（ネストもほどく）
  m = /^([A-Z_]+)\((.+)\)$/.exec(name)
  if (m && MOD_NAME_BITS[m[1]] !== undefined) {
    const inner = meaningOfName(m[2])
    if (inner.kind === 'basic') return { kind: 'basic', name: inner.name, mods: inner.mods | MOD_NAME_BITS[m[1]] }
  }
  if (BASIC[name]) return { kind: 'basic', name, mods: 0 }
  if (/^0x[0-9a-f]+$/.test(name)) return { kind: 'raw', code: parseInt(name, 16), name }
  return { kind: 'special', name }
}

export function meaningOf(code: number, codec: KeycodeCodec): KeyMeaning {
  const name = codec.serialize(code)
  // このデバイスでは使えない名前（v5 の仮の番号）は、「番号だけのキー」としてあつかう（安全とはみなさない）
  const base = name.replace(/^LT\d+\((.+)\)$/, '$1')
  if (!name.startsWith('0x') && codec.isPlaceholder(base)) return { kind: 'raw', code, name: '0x' + code.toString(16) }
  return meaningOfName(name)
}

/** 「⌘＋Z」「Ctrl＋Shift＋Z」の形 */
export function comboText(mods: number, name: string, os: Os, layout: HostLayout): string {
  const parts = modSymbols(mods & 0x0f, os)
  const key = modKeySymbol(name, os) ?? keySymbol(name, layout)
  const keyLabel = key === '␣' ? 'Space' : key
  if (os === 'mac') return parts.length ? parts.join('') + keyLabel : keyLabel
  return [...parts, keyLabel].join('＋')
}

/** 危ないキー（Vary Gear が自動で入れない） */
export function isDangerName(name: string): boolean {
  return /^(QK_BOOT|QK_CLEAR_EEPROM|QK_REBOOT|QK_DEBUG_TOGGLE|EE_CLR|QK_MAKE|RESET|DEBUG)$/.test(name)
}

/**
 * 「安全な種類」か（すぐ入れてよいもの）
 * ふつうのキー・修飾の組み合わせ・レイヤーの出入り・ワンショット修飾・何もしない/下と同じ
 */
export function isSafeMeaning(m: KeyMeaning): boolean {
  switch (m.kind) {
    case 'basic':
      return BASIC[m.name]?.cat !== 'danger' && !isDangerName(m.name)
    case 'none': case 'trns': case 'layer': case 'osm':
      return true
    case 'layer-tap': case 'mod-tap':
      return isSafeMeaning(m.tap)
    case 'special':
      return ['FN_MO13', 'FN_MO23', 'QK_LAYER_LOCK', 'QK_REPEAT_KEY', 'QK_CAPS_WORD_TOGGLE', 'KC_GESC'].includes(m.name)
    default:
      return false
  }
}
