// SPDX-License-Identifier: GPL-2.0-or-later
// 「ことばでマッピング」：AI に渡すファイルを作る係と、AI の答えを読む係（検問つき）。
// AI に渡すのは、キーの配置と、使う人が書いたことばだけ。名前・メール・マクロの中身は入れない。

import type { KeycodeCodec } from './keycodes/codec'
import { BASIC, MOD, meaningOf, isSafeMeaning, type HostLayout, type KeyMeaning, type Os } from './keycodes/friendly'
import { parseShortcut, comboToCode } from './keycodes/shortcut'
import { addressOf, buildAddresses, slotOf, type AddressMap } from './address'
import { getSlot, slotId, type KeyboardState, type KeySlot, type SlotChange } from './keymap'
import type { VaryGearExtra } from './vil'
import { uidHex } from './uid'

export const AI_FORMAT = 'vary-gear-ai'
export const ANSWER_FORMAT = 'vary-gear-answer'
export const ANSWER_MAX_LENGTH = 256 * 1024
export const ANSWER_MAX_KEYS = 600

/** AI に書いてもらう「特別なキー」の名前 */
const SPECIAL: Record<string, string> = {
  None: 'KC_NO', Transparent: 'KC_TRNS',
  VolumeUp: 'KC_VOLU', VolumeDown: 'KC_VOLD', Mute: 'KC_MUTE', PlayPause: 'KC_MPLY', NextTrack: 'KC_MNXT', PrevTrack: 'KC_MPRV',
  BrightnessUp: 'KC_BRIU', BrightnessDown: 'KC_BRID',
  ScrollUp: 'KC_WH_U', ScrollDown: 'KC_WH_D', ScrollLeft: 'KC_WH_L', ScrollRight: 'KC_WH_R',
  MouseLeftClick: 'KC_BTN1', MouseRightClick: 'KC_BTN2', MouseMiddleClick: 'KC_BTN3',
  MouseUp: 'KC_MS_U', MouseDown: 'KC_MS_D', MouseLeft: 'KC_MS_L', MouseRight: 'KC_MS_R',
  Eisu: 'KC_LANG2', Kana: 'KC_LANG1', Henkan: 'KC_HENK', Muhenkan: 'KC_MHEN',
  Fn1: 'FN_MO13', Fn2: 'FN_MO23',
}
const SPECIAL_BY_NAME: Record<string, string> = Object.fromEntries(Object.entries(SPECIAL).map(([k, v]) => [v, k]))

const KEY_AI: Record<string, string> = {
  KC_SPACE: 'Space', KC_ENTER: 'Enter', KC_ESCAPE: 'Esc', KC_TAB: 'Tab', KC_BSPACE: 'Backspace', KC_DELETE: 'Delete',
  KC_INSERT: 'Insert', KC_HOME: 'Home', KC_END: 'End', KC_PGUP: 'PageUp', KC_PGDOWN: 'PageDown',
  KC_LEFT: 'Left', KC_RIGHT: 'Right', KC_UP: 'Up', KC_DOWN: 'Down', KC_CAPSLOCK: 'CapsLock', KC_PSCREEN: 'PrintScreen',
  KC_APPLICATION: 'Menu',
}

const SYMBOL_US: Record<string, string> = {
  KC_MINUS: '-', KC_EQUAL: '=', KC_LBRACKET: '[', KC_RBRACKET: ']', KC_BSLASH: '\\', KC_SCOLON: ';', KC_QUOTE: "'",
  KC_GRAVE: '`', KC_COMMA: ',', KC_DOT: '.', KC_SLASH: '/',
}
const SYMBOL_JIS: Record<string, string> = {
  KC_MINUS: '-', KC_EQUAL: '^', KC_LBRACKET: '@', KC_RBRACKET: '[', KC_NONUS_HASH: ']', KC_SCOLON: ';', KC_QUOTE: ':',
  KC_COMMA: ',', KC_DOT: '.', KC_SLASH: '/', KC_RO: '\\', KC_JYEN: '¥',
}

/** キー1つを AI の書きかたに（"Cmd+Shift+Z"） */
export function keyToAiText(m: KeyMeaning, os: Os, layout: HostLayout, macroName = 'Macro'): string {
  switch (m.kind) {
    case 'none': return 'None'
    case 'trns': return 'Transparent'
    case 'layer': return `${m.action}(${m.layer})`
    case 'layer-tap': return `LT(${m.layer}, ${keyToAiText(m.tap, os, layout)})`
    case 'macro': return `${macroName}${m.index + 1}`
    case 'tapdance': return `TapDance${m.index + 1}`
    case 'user': return `Custom${m.index + 1}`
    case 'mod-tap': return `ModTap(${modsAi(m.mods, os).join('+')}, ${keyToAiText(m.tap, os, layout)})`
    case 'osm': return `OneShot(${modsAi(m.mods, os).join('+')})`
    case 'raw': return `vial:${m.name}`
    case 'special': return SPECIAL_BY_NAME[m.name] ?? `vial:${m.name}`
    case 'basic': {
      const parts = modsAi(m.mods, os)
      let key: string
      if (SPECIAL_BY_NAME[m.name]) key = SPECIAL_BY_NAME[m.name]
      else if (KEY_AI[m.name]) key = KEY_AI[m.name]
      else if (/^KC_[A-Z]$/.test(m.name) || /^KC_[0-9]$/.test(m.name)) key = m.name.slice(3)
      else if (/^KC_KP_[0-9]$/.test(m.name)) key = `Num${m.name.slice(6)}`
      else if (/^KC_F[0-9]{1,2}$/.test(m.name)) key = m.name.slice(3)
      else if ((layout === 'jis' ? SYMBOL_JIS : SYMBOL_US)[m.name]) key = (layout === 'jis' ? SYMBOL_JIS : SYMBOL_US)[m.name]
      else if (m.name === 'KC_LGUI' || m.name === 'KC_RGUI') key = os === 'mac' ? 'Cmd' : 'Win'
      else if (m.name === 'KC_LCTRL' || m.name === 'KC_RCTRL') key = 'Ctrl'
      else if (m.name === 'KC_LALT' || m.name === 'KC_RALT') key = 'Alt'
      else if (m.name === 'KC_LSHIFT' || m.name === 'KC_RSHIFT') key = 'Shift'
      else key = `vial:${m.name}`
      return [...parts, key].join('+')
    }
  }
}

function modsAi(mods: number, os: Os): string[] {
  const out: string[] = []
  if (mods & MOD.CTRL) out.push('Ctrl')
  if (mods & MOD.ALT) out.push('Alt')
  if (mods & MOD.SHIFT) out.push('Shift')
  if (mods & MOD.GUI) out.push(os === 'mac' ? 'Cmd' : 'Win')
  return out
}

/** ロックするキー（AI に変えさせない） */
export function isLockedForAi(m: KeyMeaning): boolean {
  return !isSafeMeaning(m) || m.kind === 'macro'
}

export interface AiContext {
  state: KeyboardState
  codec: KeycodeCodec
  extra: VaryGearExtra
  layout: HostLayout
}

export function layerOs(extra: VaryGearExtra, layer: number): Os {
  return extra.layer_os?.[layer] === 'win' ? 'win' : 'mac'
}

/** AI に渡す JSON（データ） */
export function buildAiData(ctx: AiContext, layers?: number[]) {
  const { state, codec, extra, layout } = ctx
  const addr = buildAddresses(state.def)
  const notes = extra.notes ?? {}
  const special: Record<string, string> = {
    None: 'does nothing', Transparent: 'same as the layer below',
    'TO(n)': 'switch to layer n and stay', 'MO(n)': 'layer n only while held', 'TG(n)': 'toggle layer n on/off',
    'OSL(n)': 'layer n for the next key only', 'TT(n)': 'hold for layer n, tap several times to toggle',
    'LT(n, key)': 'tap for key, hold for layer n (n = 0..15)', Fn1: 'with Fn2 held together: layer 3', Fn2: 'with Fn1 held together: layer 3',
  }
  for (const k of Object.keys(SPECIAL)) if (!special[k]) special[k] = SPECIAL[k].replace(/^KC_/, '')
  const custom = state.def.customKeycodes ?? []
  custom.forEach((c, i) => { special[`Custom${i + 1}`] = `${c.shortName || c.name} (this device only; do not use)` })
  const pick = layers ?? Array.from({ length: state.layers }, (_, i) => i)
  return {
    format: AI_FORMAT,
    version: 1,
    device: { name: state.def.name, id: uidHex(state.uid), layers: state.layers },
    host: { keyboard_layout: layout === 'jis' ? 'JIS' : 'US' },
    map: addr.lines,
    special_keys: special,
    layers: pick.map((layer) => {
      const os = layerOs(extra, layer)
      const keys: Record<string, unknown>[] = []
      const push = (slot: KeySlot) => {
        const code = getSlot(state, slot)
        if (code < 0) return
        const m = meaningOf(code, codec)
        const want = notes[slotId(slot)]?.trim()
        const item: Record<string, unknown> = { at: addressOf(addr, slot), now: keyToAiText(m, os, layout) }
        if (want) item.want = want.slice(0, 200)
        if (isLockedForAi(m)) item.lock = true
        keys.push(item)
      }
      for (const k of state.def.keys) push({ kind: 'key', layer, row: k.row, col: k.col })
      for (const idx of [...new Set(state.def.encoders.map((e) => e.idx))].sort((a, b) => a - b)) {
        for (const dir of [0, 1]) push({ kind: 'encoder', layer, idx, dir })
      }
      return {
        layer,
        name: (extra.layer_names?.[layer] ?? '').slice(0, 40),
        os: os === 'mac' ? 'iPad/Mac' : 'Windows',
        app: (extra.apps?.[layer] ?? '').slice(0, 60),
        keys,
      }
    }),
  }
}

export interface Letter { head: string; body: string; rules: string; answerTitle: string }

/** AI に渡すファイルの全文（手紙＋データ） */
export function buildAiFileText(ctx: AiContext, letter: Letter, layers?: number[]): string {
  const data = buildAiData(ctx, layers)
  const example = {
    format: ANSWER_FORMAT, version: 1, device_id: data.device.id,
    keys: [{ layer: 0, at: 'A1', send: 'Cmd+Z', sure: true, note: '' }],
    suggestions: [''],
  }
  return [
    letter.head,
    '',
    letter.body,
    '',
    letter.rules,
    '',
    `## ${letter.answerTitle}`,
    '```json',
    JSON.stringify(example, null, 2),
    '```',
    '',
    '## data',
    '```json',
    JSON.stringify(data, null, 2),
    '```',
    '',
  ].join('\n')
}

// ---------- 答えを読む ----------

export type AnswerProblem =
  | { code: 'errNoJson' } | { code: 'errFormat' } | { code: 'errUid' } | { code: 'errTooBig' } | { code: 'errTooMany' }
  | { code: 'errLayer'; layer: string } | { code: 'errAt'; at: string } | { code: 'errSend'; at: string; send: string }
  | { code: 'errLock'; at: string } | { code: 'errNoWant'; at: string } | { code: 'errMacro'; at: string }
  | { code: 'errUnsafe'; at: string; send: string }

export interface AnswerResult {
  changes: SlotChange[]
  unsure: KeySlot[]
  notes: Record<string, string>
  suggestions: string[]
  problems: AnswerProblem[]
}

/** 返事の文の中から JSON のかたまりを探す（どんな文でも、文の長さに比例する手間で終わる） */
export function findAnswerJson(text: string): unknown | null {
  const pick = (cands: Iterable<string>): unknown | null => {
    const parsed: unknown[] = []
    let tries = 0
    let budget = 4 * 1024 * 1024
    for (const c of cands) {
      if (tries++ >= 50 || budget <= 0) break
      budget -= c.length
      try { parsed.push(JSON.parse(c.trim())) } catch { /* つぎ */ }
    }
    const isObj = (o: unknown): o is Record<string, unknown> => !!o && typeof o === 'object' && !Array.isArray(o)
    return parsed.find((o) => isObj(o) && o.format === ANSWER_FORMAT)
      ?? parsed.find((o) => isObj(o) && Array.isArray(o.keys))
      ?? null
  }
  // 1) ```json … ``` のかこみ
  const fenced: string[] = []
  const fence = /```(?:json)?\s*([\s\S]*?)```/g
  let m: RegExpExecArray | null
  while ((m = fence.exec(text)) && fenced.length < 50) fenced.push(m[1])
  const f = pick(fenced)
  if (f) return f
  // 2) かっこの対応で { … } を拾う（1回なめるだけ）
  const pairs: [number, number][] = []
  const stack: number[] = []
  let inStr = false
  for (let j = 0; j < text.length; j++) {
    const c = text[j]
    // JSON の文字列は改行をまたがないので、文の中のはぐれた " は行の終わりで打ち消す
    if (inStr) { if (c === '\\') j++; else if (c === '"' || c === '\n') inStr = false; continue }
    if (c === '"') inStr = true
    else if (c === '{') stack.push(j)
    else if (c === '}' && stack.length) pairs.push([stack.pop()!, j])
  }
  // 外側のかたまりから順に試す
  pairs.sort((x, y) => x[0] - y[0] || y[1] - x[1])
  function* slices() { for (const [i, j] of pairs) yield text.slice(i, j + 1) }
  return pick(slices())
}

/** "Cmd+Z" "TO(1)" "LT(1, Space)" → キーコード */
export function aiTextToCode(send: string, codec: KeycodeCodec, layout: HostLayout): number | null {
  const s = send.normalize('NFKC').trim()
  if (!s || s.length > 60) return null
  if (SPECIAL[s]) return codec.value(SPECIAL[s]) ?? null
  let m = /^(TO|MO|TG|TT|OSL|DF|PDF)\(\s*(\d{1,2})\s*\)$/i.exec(s)
  if (m) return codec.deserialize(`${m[1].toUpperCase()}(${parseInt(m[2], 10)})`)
  m = /^LT\(\s*(\d{1,2})\s*,\s*(.+)\)$/i.exec(s)
  if (m) {
    const inner = aiTextToCode(m[2], codec, layout)
    if (inner === null || inner > 0xff) return null
    return codec.deserialize(`LT(${parseInt(m[1], 10)}, ${codec.serialize(inner)})`)
  }
  if (/^vial:/i.test(s)) return codec.deserialize(s.slice(5).trim())
  if (/^(macro|tapdance|custom)\d+$/i.test(s)) {
    const mm = /^(macro|tapdance|custom)(\d+)$/i.exec(s)!
    const n = parseInt(mm[2], 10) - 1
    const kind = mm[1].toLowerCase()
    return codec.deserialize(kind === 'macro' ? `M${n}` : kind === 'tapdance' ? `TD(${n})` : `USER${String(n).padStart(2, '0')}`)
  }
  const c = parseShortcut(s, layout)
  if (!c) return null
  return comboToCode(c, codec)
}

export function readAnswer(text: string, ctx: AiContext): AnswerResult {
  const res: AnswerResult = { changes: [], unsure: [], notes: {}, suggestions: [], problems: [] }
  if (text.length > ANSWER_MAX_LENGTH) { res.problems.push({ code: 'errTooBig' }); return res }
  const o = findAnswerJson(text) as Record<string, unknown> | null
  if (!o) { res.problems.push({ code: 'errNoJson' }); return res }
  if (o.format !== undefined && o.format !== ANSWER_FORMAT) { res.problems.push({ code: 'errFormat' }); return res }
  if (typeof o.device_id === 'string' && o.device_id.toUpperCase() !== uidHex(ctx.state.uid)) {
    res.problems.push({ code: 'errUid' })
    return res
  }
  const keys = Array.isArray(o.keys) ? o.keys : []
  if (keys.length > ANSWER_MAX_KEYS) { res.problems.push({ code: 'errTooMany' }); return res }
  if (Array.isArray(o.suggestions)) {
    res.suggestions = o.suggestions.filter((x): x is string => typeof x === 'string' && x.trim() !== '').slice(0, 20).map((x) => x.slice(0, 300))
  }
  const addr: AddressMap = buildAddresses(ctx.state.def)
  const notes = ctx.extra.notes ?? {}
  const seen = new Set<string>()
  for (const raw of keys) {
    if (!raw || typeof raw !== 'object') continue
    const k = raw as Record<string, unknown>
    const layer = typeof k.layer === 'number' ? k.layer : typeof k.layer === 'string' && /^\d+$/.test(k.layer) ? parseInt(k.layer, 10) : NaN
    const at = String(k.at ?? '').slice(0, 10)
    const send = String(k.send ?? '').slice(0, 60)
    if (!Number.isInteger(layer) || layer < 0 || layer >= ctx.state.layers) { res.problems.push({ code: 'errLayer', layer: String(k.layer).slice(0, 10) }); continue }
    const slot = slotOf(addr, layer, at)
    const atLabel = `${layer}:${at}`
    if (!slot) { res.problems.push({ code: 'errAt', at: atLabel }); continue }
    const cur = getSlot(ctx.state, slot)
    if (cur < 0) { res.problems.push({ code: 'errAt', at: atLabel }); continue }
    if (isLockedForAi(meaningOf(cur, ctx.codec))) { res.problems.push({ code: 'errLock', at: atLabel }); continue }
    if (!notes[slotId(slot)]?.trim()) { res.problems.push({ code: 'errNoWant', at: atLabel }); continue }
    if (/^macro\d+$/i.test(send.trim()) || /^M\d+$/.test(send.trim())) { res.problems.push({ code: 'errMacro', at: atLabel }); continue }
    const code = aiTextToCode(send, ctx.codec, ctx.layout)
    if (code === null) { res.problems.push({ code: 'errSend', at: atLabel, send }); continue }
    const m = meaningOf(code, ctx.codec)
    if (m.kind === 'macro') { res.problems.push({ code: 'errMacro', at: atLabel }); continue }
    if (!isSafeMeaning(m)) { res.problems.push({ code: 'errUnsafe', at: atLabel, send }); continue }
    const id = slotId(slot)
    if (seen.has(id)) continue
    seen.add(id)
    if (code !== cur) res.changes.push({ slot, before: cur, after: code })
    if (k.sure === false) res.unsure.push(slot)
    if (typeof k.note === 'string' && k.note.trim()) res.notes[id] = k.note.slice(0, 200)
  }
  return res
}

/** 検問で止まったときの「AI に送り直す文」 */
export function resendText(head: string, lines: string[]): string {
  return [head, '', ...lines.map((l) => `- ${l}`)].join('\n')
}

export { BASIC }
