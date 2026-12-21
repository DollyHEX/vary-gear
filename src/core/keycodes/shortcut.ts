// SPDX-License-Identifier: GPL-2.0-or-later
// ショートカットの書きかた（「Cmd+Shift+Z」「⇧⌘Z」「Ctrl+Z」）を読む係と、
// 「取り消し」「undo」「復原」で探せる、よく使うショートカットの表。

import type { KeycodeCodec } from './codec'
import { BASIC, MOD, type HostLayout, type Os } from './friendly'

export interface Combo { mods: number; name: string }

const MOD_WORDS: Record<string, number> = {
  cmd: MOD.GUI, command: MOD.GUI, '⌘': MOD.GUI, win: MOD.GUI, windows: MOD.GUI, gui: MOD.GUI, super: MOD.GUI, meta: MOD.GUI,
  ctrl: MOD.CTRL, control: MOD.CTRL, ctl: MOD.CTRL, '⌃': MOD.CTRL, '^': MOD.CTRL,
  alt: MOD.ALT, option: MOD.ALT, opt: MOD.ALT, '⌥': MOD.ALT,
  shift: MOD.SHIFT, '⇧': MOD.SHIFT,
}

/** 名前で書かれたキー（AIの答えの書きかた・検索） */
const KEY_WORDS: Record<string, string> = {
  space: 'KC_SPACE', spacebar: 'KC_SPACE', enter: 'KC_ENTER', return: 'KC_ENTER', esc: 'KC_ESCAPE', escape: 'KC_ESCAPE',
  tab: 'KC_TAB', backspace: 'KC_BSPACE', bksp: 'KC_BSPACE', delete: 'KC_DELETE', del: 'KC_DELETE', forwarddelete: 'KC_DELETE',
  insert: 'KC_INSERT', home: 'KC_HOME', end: 'KC_END', pageup: 'KC_PGUP', pgup: 'KC_PGUP', pagedown: 'KC_PGDOWN', pgdn: 'KC_PGDOWN',
  left: 'KC_LEFT', right: 'KC_RIGHT', up: 'KC_UP', down: 'KC_DOWN', capslock: 'KC_CAPSLOCK', caps: 'KC_CAPSLOCK',
  printscreen: 'KC_PSCREEN', prtsc: 'KC_PSCREEN', menu: 'KC_APPLICATION',
  '←': 'KC_LEFT', '→': 'KC_RIGHT', '↑': 'KC_UP', '↓': 'KC_DOWN', '⏎': 'KC_ENTER', '⌫': 'KC_BSPACE', '⌦': 'KC_DELETE', '⇥': 'KC_TAB',
  volumeup: 'KC_VOLU', volup: 'KC_VOLU', volumedown: 'KC_VOLD', voldown: 'KC_VOLD', mute: 'KC_MUTE',
  playpause: 'KC_MPLY', play: 'KC_MPLY', next: 'KC_MNXT', nexttrack: 'KC_MNXT', prev: 'KC_MPRV', previous: 'KC_MPRV', prevtrack: 'KC_MPRV',
  brightnessup: 'KC_BRIU', brightnessdown: 'KC_BRID',
  eisu: 'KC_LANG2', '英数': 'KC_LANG2', kana: 'KC_LANG1', 'かな': 'KC_LANG1', henkan: 'KC_HENK', muhenkan: 'KC_MHEN',
}

/** US 配列で「その文字を打つ」キー（記号は打ちたい文字で書いてもらう） */
const CHAR_US: Record<string, Combo> = {}
const CHAR_JIS: Record<string, Combo> = {}
{
  const plain = (n: string): Combo => ({ mods: 0, name: n })
  const sh = (n: string): Combo => ({ mods: MOD.SHIFT, name: n })
  const us: [string, Combo][] = [
    ['-', plain('KC_MINUS')], ['=', plain('KC_EQUAL')], ['[', plain('KC_LBRACKET')], [']', plain('KC_RBRACKET')],
    ['\\', plain('KC_BSLASH')], [';', plain('KC_SCOLON')], ["'", plain('KC_QUOTE')], ['`', plain('KC_GRAVE')],
    [',', plain('KC_COMMA')], ['.', plain('KC_DOT')], ['/', plain('KC_SLASH')],
    ['!', sh('KC_1')], ['@', sh('KC_2')], ['#', sh('KC_3')], ['$', sh('KC_4')], ['%', sh('KC_5')], ['^', sh('KC_6')],
    ['&', sh('KC_7')], ['*', sh('KC_8')], ['(', sh('KC_9')], [')', sh('KC_0')], ['_', sh('KC_MINUS')], ['+', sh('KC_EQUAL')],
    ['{', sh('KC_LBRACKET')], ['}', sh('KC_RBRACKET')], ['|', sh('KC_BSLASH')], [':', sh('KC_SCOLON')], ['"', sh('KC_QUOTE')],
    ['~', sh('KC_GRAVE')], ['<', sh('KC_COMMA')], ['>', sh('KC_DOT')], ['?', sh('KC_SLASH')],
  ]
  const jis: [string, Combo][] = [
    ['-', plain('KC_MINUS')], ['^', plain('KC_EQUAL')], ['@', plain('KC_LBRACKET')], ['[', plain('KC_RBRACKET')],
    [']', plain('KC_NONUS_HASH')], [';', plain('KC_SCOLON')], [':', plain('KC_QUOTE')], [',', plain('KC_COMMA')],
    ['.', plain('KC_DOT')], ['/', plain('KC_SLASH')], ['\\', plain('KC_RO')], ['¥', plain('KC_JYEN')],
    ['!', sh('KC_1')], ['"', sh('KC_2')], ['#', sh('KC_3')], ['$', sh('KC_4')], ['%', sh('KC_5')], ['&', sh('KC_6')],
    ["'", sh('KC_7')], ['(', sh('KC_8')], [')', sh('KC_9')], ['=', sh('KC_MINUS')], ['~', sh('KC_EQUAL')],
    ['`', sh('KC_LBRACKET')], ['{', sh('KC_RBRACKET')], ['}', sh('KC_NONUS_HASH')], ['+', sh('KC_SCOLON')], ['*', sh('KC_QUOTE')],
    ['<', sh('KC_COMMA')], ['>', sh('KC_DOT')], ['?', sh('KC_SLASH')], ['_', sh('KC_RO')], ['|', sh('KC_JYEN')],
  ]
  for (const [c, v] of us) CHAR_US[c] = v
  for (const [c, v] of jis) CHAR_JIS[c] = v
}

function keyFromToken(tok: string, layout: HostLayout): Combo | null {
  const t = tok.trim()
  if (!t) return null
  const low = t.toLowerCase().replace(/[\s_-]/g, '')
  if (KEY_WORDS[t]) return { mods: 0, name: KEY_WORDS[t] }
  if (KEY_WORDS[low]) return { mods: 0, name: KEY_WORDS[low] }
  if (/^[a-z]$/i.test(t)) return { mods: 0, name: `KC_${t.toUpperCase()}` }
  if (/^[0-9]$/.test(t)) return { mods: 0, name: `KC_${t}` }
  let m = /^(?:num|numpad|kp|テンキー)\s*([0-9])$/i.exec(t)
  if (m) return { mods: 0, name: `KC_KP_${m[1]}` }
  m = /^f([0-9]{1,2})$/i.exec(t)
  if (m && +m[1] >= 1 && +m[1] <= 24) return { mods: 0, name: `KC_F${m[1]}` }
  if (/^KC_[A-Z0-9_]+$/.test(t) && BASIC[t]) return { mods: 0, name: t }
  const ch = (layout === 'jis' ? CHAR_JIS : CHAR_US)[t]
  if (ch) return ch
  return null
}

/**
 * 「Cmd+Shift+Z」「⇧⌘Z」「Ctrl＋Z」「Num1」→ { 修飾, キー名 }
 * 読めないときは null
 */
export function parseShortcut(text: string, layout: HostLayout = 'us'): Combo | null {
  let s = text.normalize('NFKC').trim()
  if (!s || s.length > 40) return null
  let mods = 0
  // ⌘⌥⇧⌃ を前から食べる
  while (s.length > 1 && '⌘⌥⇧⌃'.includes(s[0])) {
    mods |= MOD_WORDS[s[0]]
    s = s.slice(1).trim()
  }
  // 「+」区切り（最後のキーが「+」そのもののときに気をつける）
  const parts: string[] = []
  if (s === '+') parts.push('+')
  else {
    const raw = s.split('+')
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] === '' && i === raw.length - 1 && i > 0) parts.push('+')
      else if (raw[i] !== '') parts.push(raw[i])
    }
  }
  if (parts.length === 0) return null
  for (const p of parts.slice(0, -1)) {
    const w = MOD_WORDS[p.trim().toLowerCase()] ?? MOD_WORDS[p.trim()]
    if (w === undefined) return null
    mods |= w
  }
  const last = parts[parts.length - 1]
  // 「⌘Z」のように最後のかたまりに修飾が残っていたら
  let lastTok = last.trim()
  while (lastTok.length > 1 && '⌘⌥⇧⌃'.includes(lastTok[0])) {
    mods |= MOD_WORDS[lastTok[0]]
    lastTok = lastTok.slice(1)
  }
  const lastMod = MOD_WORDS[lastTok.toLowerCase()]
  if (lastMod !== undefined && parts.length === 1 && mods === 0) {
    // 修飾キーだけ（「Cmd」）
    const name = { [MOD.GUI]: 'KC_LGUI', [MOD.CTRL]: 'KC_LCTRL', [MOD.ALT]: 'KC_LALT', [MOD.SHIFT]: 'KC_LSHIFT' }[lastMod]
    return name ? { mods: 0, name } : null
  }
  const k = keyFromToken(lastTok, layout)
  if (!k) return null
  return { mods: mods | k.mods, name: k.name }
}

/** Combo → キーコード番号 */
export function comboToCode(c: Combo, codec: KeycodeCodec): number | null {
  const base = codec.value(c.name)
  if (base === undefined || base > 0xff) return null
  if (c.mods === 0) return base
  return (c.mods << 8) | base
}

/** キーコード番号 → Combo（ふつうのキー＋修飾だけ） */
export function codeToCombo(code: number, codec: KeycodeCodec): Combo | null {
  if (code < 0 || code > 0x1fff) return null
  const name = codec.serialize(code & 0xff)
  if (!BASIC[name]) return null
  return { mods: (code >> 8) & 0x1f, name }
}

export interface ShortcutEntry {
  id: string
  mac: string
  win: string
  /** 探すときのことば（3つのことば・ひらがなも） */
  words: string[]
}

/** よく使うショートカット（画面の名前は辞書 sc.<id>） */
export const SHORTCUTS: ShortcutEntry[] = [
  { id: 'undo', mac: '⌘Z', win: 'Ctrl+Z', words: ['取り消し', 'とりけし', '戻る', 'もどる', 'もどす', '元に戻す', 'アンドゥ', 'undo', '復原', '還原', '撤銷'] },
  { id: 'redo', mac: '⇧⌘Z', win: 'Ctrl+Y', words: ['やり直し', 'やりなおし', 'リドゥ', 'redo', '重做', '取消復原'] },
  { id: 'copy', mac: '⌘C', win: 'Ctrl+C', words: ['コピー', 'こぴー', '写す', 'copy', '複製', '拷貝'] },
  { id: 'paste', mac: '⌘V', win: 'Ctrl+V', words: ['貼りつけ', '貼り付け', 'はりつけ', 'ペースト', 'paste', '貼上'] },
  { id: 'cut', mac: '⌘X', win: 'Ctrl+X', words: ['切り取り', 'きりとり', 'カット', 'cut', '剪下'] },
  { id: 'save', mac: '⌘S', win: 'Ctrl+S', words: ['保存', 'ほぞん', 'セーブ', 'save', '儲存', '存檔'] },
  { id: 'saveAs', mac: '⇧⌘S', win: 'Ctrl+Shift+S', words: ['別名で保存', 'べつめい', 'save as', '另存新檔'] },
  { id: 'selectAll', mac: '⌘A', win: 'Ctrl+A', words: ['ぜんぶ選ぶ', 'すべて選択', '全選択', 'select all', '全選'] },
  { id: 'find', mac: '⌘F', win: 'Ctrl+F', words: ['探す', 'さがす', '検索', 'find', 'search', '尋找', '搜尋'] },
  { id: 'newTab', mac: '⌘T', win: 'Ctrl+T', words: ['新しいタブ', 'あたらしいタブ', 'new tab', '新分頁'] },
  { id: 'close', mac: '⌘W', win: 'Ctrl+W', words: ['閉じる', 'とじる', 'タブを閉じる', 'close', '關閉'] },
  { id: 'quit', mac: '⌘Q', win: 'Alt+F4', words: ['アプリを終わる', '終了', 'おわる', 'quit', 'exit', '結束', '離開'] },
  { id: 'print', mac: '⌘P', win: 'Ctrl+P', words: ['印刷', 'いんさつ', 'print', '列印'] },
  { id: 'new', mac: '⌘N', win: 'Ctrl+N', words: ['新規', 'しんき', '新しく作る', 'new', '新增'] },
  { id: 'open', mac: '⌘O', win: 'Ctrl+O', words: ['開く', 'ひらく', 'open', '開啟'] },
  { id: 'zoomIn', mac: '⌘=', win: 'Ctrl+=', words: ['拡大', 'かくだい', 'ズームイン', 'zoom in', '放大'] },
  { id: 'zoomOut', mac: '⌘-', win: 'Ctrl+-', words: ['縮小', 'しゅくしょう', 'ズームアウト', 'zoom out', '縮小'] },
  { id: 'reload', mac: '⌘R', win: 'Ctrl+R', words: ['再読みこみ', '更新', 'リロード', 'reload', 'refresh', '重新整理'] },
  { id: 'switchApp', mac: '⌘Tab', win: 'Alt+Tab', words: ['アプリ切りかえ', 'アプリを切りかえ', 'switch app', '切換程式'] },
  { id: 'screenshot', mac: '⇧⌘4', win: 'Win+Shift+S', words: ['スクショ', 'スクリーンショット', '画面を撮る', 'screenshot', '截圖'] },
  { id: 'emoji', mac: '⌃⌘Space', win: 'Win+.', words: ['絵文字', 'えもじ', 'emoji', '表情符號'] },
  { id: 'lockScreen', mac: '⌃⌘Q', win: 'Win+L', words: ['画面ロック', 'ロック', 'lock screen', '鎖定螢幕'] },
  { id: 'bold', mac: '⌘B', win: 'Ctrl+B', words: ['太字', 'ふとじ', 'bold', '粗體'] },
]

function sameCombo(a: Combo | null, b: Combo | null) {
  return !!a && !!b && a.name === b.name && (a.mods & 0x0f) === (b.mods & 0x0f)
}

/** そのキーが、よく使うショートカットのどれか（OS に合わせて） */
export function shortcutFor(c: Combo, os: Os): ShortcutEntry | null {
  for (const e of SHORTCUTS) {
    if (sameCombo(parseShortcut(os === 'mac' ? e.mac : e.win), c)) return e
  }
  // Mac の「やり直し」は ⇧⌘Z。Windows でも Ctrl+Shift+Z をやり直しとする
  if (os === 'win' && sameCombo(parseShortcut('Ctrl+Shift+Z'), c)) return SHORTCUTS[1]
  return null
}

/** ⌘ ⇄ Ctrl を入れかえる（OS の札を変えたとき） */
export function swapGuiCtrl(mods: number): number {
  const g = mods & MOD.GUI
  const c = mods & MOD.CTRL
  return (mods & ~(MOD.GUI | MOD.CTRL)) | (g ? MOD.CTRL : 0) | (c ? MOD.GUI : 0)
}

/**
 * OS を変えたときの入れかえ案。合わないもの（⌘Q と Alt+F4）は mismatch に入れる
 */
export function convertForOs(c: Combo, from: Os, to: Os): { combo: Combo; mismatch: ShortcutEntry | null } {
  if (from === to) return { combo: c, mismatch: null }
  const swapped: Combo = { mods: swapGuiCtrl(c.mods), name: c.name }
  if (c.mods === 0) {
    const lone: Record<string, string> = { KC_LGUI: 'KC_LCTRL', KC_LCTRL: 'KC_LGUI', KC_RGUI: 'KC_RCTRL', KC_RCTRL: 'KC_RGUI' }
    if (lone[c.name]) swapped.name = lone[c.name]
  }
  const entry = shortcutFor(c, from)
  if (entry) {
    const target = parseShortcut(to === 'mac' ? entry.mac : entry.win)
    if (target && !sameCombo(target, swapped)) return { combo: swapped, mismatch: entry }
  }
  return { combo: swapped, mismatch: null }
}

export interface SearchHit { kind: 'shortcut'; entry: ShortcutEntry }
export type SearchResult = SearchHit | { kind: 'combo'; combo: Combo }

function norm(s: string) {
  return s.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
}

/**
 * 検索窓。「⌘Z」「Ctrl+Z」「取り消し」「undo」「復原」どれでも
 * names：画面のことば（辞書の sc.<id>）も探す
 */
export function searchShortcuts(q: string, layout: HostLayout, names: Record<string, string> = {}): SearchResult[] {
  const query = norm(q)
  if (!query) return []
  const out: SearchResult[] = []
  const typed = parseShortcut(q, layout)
  for (const e of SHORTCUTS) {
    const hitWord = e.words.some((w) => norm(w).includes(query) || (query.length >= 2 && query.includes(norm(w))))
    const hitName = names[e.id] ? norm(names[e.id]).includes(query) : false
    const hitCombo = typed && (sameCombo(parseShortcut(e.mac), typed) || sameCombo(parseShortcut(e.win), typed) ||
      (e.id === 'redo' && sameCombo(parseShortcut('Ctrl+Shift+Z'), typed)))
    if (hitWord || hitName || hitCombo) out.push({ kind: 'shortcut', entry: e })
  }
  if (typed && !out.length) out.push({ kind: 'combo', combo: typed })
  else if (typed) out.push({ kind: 'combo', combo: typed })
  return out
}
