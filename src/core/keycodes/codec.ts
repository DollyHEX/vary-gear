// SPDX-License-Identifier: GPL-2.0-or-later
// キーコードの番号 ⇄ 名前（.vil に書く名前）の変換。
// vial-gui の Keycode.serialize / recreate_keyboard_keycodes と同じ順番・同じきまりで作る。
// （.vil を Vial 本家と1文字ちがわず同じにするため）

import { KC_V5, KC_V6, OSM_NAMES, tableFor } from './tables'

export interface KeyboardKeycodeContext {
  vialProtocol: number
  layers: number
  macroCount: number
  tapDanceCount: number
  /** 定義の customKeycodes の数（なければ null → USER00〜15） */
  customKeycodeCount: number | null
  /** 定義の vial.midi（"basic" | "advanced" | なし） */
  midi?: string | null
}

const BASIC_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => `KC_${c}`)
const BASIC_NUMS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((c) => `KC_${c}`)
const BASIC_REST = [
  'KC_ENTER', 'KC_ESCAPE', 'KC_BSPACE', 'KC_TAB', 'KC_SPACE', 'KC_MINUS', 'KC_EQUAL', 'KC_LBRACKET',
  'KC_RBRACKET', 'KC_BSLASH', 'KC_SCOLON', 'KC_QUOTE', 'KC_GRAVE', 'KC_COMMA', 'KC_DOT', 'KC_SLASH',
  'KC_CAPSLOCK',
  ...Array.from({ length: 12 }, (_, i) => `KC_F${i + 1}`),
  'KC_APPLICATION', 'KC_LCTRL', 'KC_LSHIFT', 'KC_LALT', 'KC_LGUI', 'KC_RCTRL', 'KC_RSHIFT', 'KC_RALT', 'KC_RGUI',
]
const NUMPAD = [
  'KC_NUMLOCK', 'KC_KP_SLASH', 'KC_KP_ASTERISK', 'KC_KP_MINUS', 'KC_KP_PLUS', 'KC_KP_ENTER',
  'KC_KP_1', 'KC_KP_2', 'KC_KP_3', 'KC_KP_4', 'KC_KP_5', 'KC_KP_6', 'KC_KP_7', 'KC_KP_8', 'KC_KP_9', 'KC_KP_0',
  'KC_KP_DOT', 'KC_KP_EQUAL', 'KC_KP_COMMA',
]
const NAV = [
  'KC_PSCREEN', 'KC_SCROLLLOCK', 'KC_PAUSE', 'KC_INSERT', 'KC_HOME', 'KC_PGUP', 'KC_DELETE', 'KC_END',
  'KC_PGDOWN', 'KC_RIGHT', 'KC_LEFT', 'KC_DOWN', 'KC_UP',
]
const SHIFTED = [
  'KC_TILD', 'KC_EXLM', 'KC_AT', 'KC_HASH', 'KC_DLR', 'KC_PERC', 'KC_CIRC', 'KC_AMPR', 'KC_ASTR', 'KC_LPRN',
  'KC_RPRN', 'KC_UNDS', 'KC_PLUS', 'KC_LCBR', 'KC_RCBR', 'KC_LT', 'KC_GT', 'KC_COLN', 'KC_PIPE', 'KC_QUES', 'KC_DQUO',
]
const ISO = ['KC_NONUS_HASH', 'KC_NONUS_BSLASH', 'KC_RO', 'KC_KANA', 'KC_JYEN', 'KC_HENK', 'KC_MHEN', 'KC_LANG1', 'KC_LANG2']
const BOOT = ['QK_BOOT', 'QK_REBOOT', 'QK_CLEAR_EEPROM']
const MOD_MASKED = [
  'LSFT(kc)', 'LCTL(kc)', 'LALT(kc)', 'LGUI(kc)', 'RSFT(kc)', 'RCTL(kc)', 'RALT(kc)', 'RGUI(kc)',
  'C_S(kc)', 'LCA(kc)', 'LCG(kc)', 'LSA(kc)', 'LAG(kc)', 'SGUI(kc)', 'LCAG(kc)', 'RCG(kc)', 'MEH(kc)', 'HYPR(kc)',
]
const MOD_TAP = [
  'LSFT_T(kc)', 'LCTL_T(kc)', 'LALT_T(kc)', 'LGUI_T(kc)', 'RSFT_T(kc)', 'RCTL_T(kc)', 'RALT_T(kc)', 'RGUI_T(kc)',
  'C_S_T(kc)', 'LCA_T(kc)', 'LCG_T(kc)', 'LSA_T(kc)', 'LAG_T(kc)', 'SGUI_T(kc)', 'LCAG_T(kc)', 'RCG_T(kc)',
  'RCAG_T(kc)', 'MEH_T(kc)', 'ALL_T(kc)',
]
const SPACE_CADET = ['KC_GESC', 'KC_LSPO', 'KC_RSPC', 'KC_LCPO', 'KC_RCPC', 'KC_LAPO', 'KC_RAPC', 'KC_SFTENT']
const QUANTUM = [
  'MAGIC_SWAP_CONTROL_CAPSLOCK', 'MAGIC_UNSWAP_CONTROL_CAPSLOCK', 'MAGIC_CAPSLOCK_TO_CONTROL',
  'MAGIC_UNCAPSLOCK_TO_CONTROL', 'MAGIC_SWAP_LCTL_LGUI', 'MAGIC_UNSWAP_LCTL_LGUI', 'MAGIC_SWAP_RCTL_RGUI',
  'MAGIC_UNSWAP_RCTL_RGUI', 'MAGIC_SWAP_CTL_GUI', 'MAGIC_UNSWAP_CTL_GUI', 'MAGIC_TOGGLE_CTL_GUI',
  'MAGIC_SWAP_LALT_LGUI', 'MAGIC_UNSWAP_LALT_LGUI', 'MAGIC_SWAP_RALT_RGUI', 'MAGIC_UNSWAP_RALT_RGUI',
  'MAGIC_SWAP_ALT_GUI', 'MAGIC_UNSWAP_ALT_GUI', 'MAGIC_TOGGLE_ALT_GUI', 'MAGIC_NO_GUI', 'MAGIC_UNNO_GUI',
  'MAGIC_TOGGLE_GUI', 'MAGIC_SWAP_GRAVE_ESC', 'MAGIC_UNSWAP_GRAVE_ESC', 'MAGIC_SWAP_BACKSLASH_BACKSPACE',
  'MAGIC_UNSWAP_BACKSLASH_BACKSPACE', 'MAGIC_HOST_NKRO', 'MAGIC_UNHOST_NKRO', 'MAGIC_TOGGLE_NKRO',
  'MAGIC_EE_HANDS_LEFT', 'MAGIC_EE_HANDS_RIGHT',
  'AU_ON', 'AU_OFF', 'AU_TOG', 'CLICKY_TOGGLE', 'CLICKY_UP', 'CLICKY_DOWN', 'CLICKY_RESET',
  'MU_ON', 'MU_OFF', 'MU_TOG', 'MU_MOD',
  'HPT_ON', 'HPT_OFF', 'HPT_TOG', 'HPT_RST', 'HPT_FBK', 'HPT_BUZ', 'HPT_MODI', 'HPT_MODD', 'HPT_CONT',
  'HPT_CONI', 'HPT_COND', 'HPT_DWLI', 'HPT_DWLD',
  'KC_ASDN', 'KC_ASUP', 'KC_ASRP', 'KC_ASON', 'KC_ASOFF', 'KC_ASTG',
  'CMB_ON', 'CMB_OFF', 'CMB_TOG',
  'QK_CAPS_WORD_TOGGLE', 'QK_REPEAT_KEY', 'QK_ALT_REPEAT_KEY',
]
const BACKLIGHT = [
  'BL_TOGG', 'BL_STEP', 'BL_BRTG', 'BL_ON', 'BL_OFF', 'BL_INC', 'BL_DEC',
  'RGB_TOG', 'RGB_MOD', 'RGB_RMOD', 'RGB_HUI', 'RGB_HUD', 'RGB_SAI', 'RGB_SAD', 'RGB_VAI', 'RGB_VAD',
  'RGB_SPI', 'RGB_SPD', 'RGB_M_P', 'RGB_M_B', 'RGB_M_R', 'RGB_M_SW', 'RGB_M_SN', 'RGB_M_K', 'RGB_M_X',
  'RGB_M_G', 'RGB_M_T',
  'RM_ON', 'RM_OFF', 'RM_TOGG', 'RM_NEXT', 'RM_PREV', 'RM_HUEU', 'RM_HUED', 'RM_SATU', 'RM_SATD',
  'RM_VALU', 'RM_VALD', 'RM_SPDU', 'RM_SPDD',
]
const MEDIA = [
  ...Array.from({ length: 12 }, (_, i) => `KC_F${i + 13}`),
  'KC_PWR', 'KC_SLEP', 'KC_WAKE', 'KC_EXEC', 'KC_HELP', 'KC_SLCT', 'KC_STOP', 'KC_AGIN', 'KC_UNDO', 'KC_CUT',
  'KC_COPY', 'KC_PSTE', 'KC_FIND', 'KC_CALC', 'KC_MAIL', 'KC_MSEL', 'KC_MYCM', 'KC_WSCH', 'KC_WHOM', 'KC_WBAK',
  'KC_WFWD', 'KC_WSTP', 'KC_WREF', 'KC_WFAV', 'KC_BRIU', 'KC_BRID', 'KC_MPRV', 'KC_MNXT', 'KC_MUTE', 'KC_VOLD',
  'KC_VOLU', 'KC__VOLDOWN', 'KC__VOLUP', 'KC_MSTP', 'KC_MPLY', 'KC_MRWD', 'KC_MFFD', 'KC_EJCT',
  'KC_MS_U', 'KC_MS_D', 'KC_MS_L', 'KC_MS_R', 'KC_BTN1', 'KC_BTN2', 'KC_BTN3', 'KC_BTN4', 'KC_BTN5',
  'KC_WH_U', 'KC_WH_D', 'KC_WH_L', 'KC_WH_R', 'KC_ACL0', 'KC_ACL1', 'KC_ACL2', 'KC_LCAP', 'KC_LNUM', 'KC_LSCR',
]
const MACRO_BASE = ['DYN_REC_START1', 'DYN_REC_START2', 'DYN_REC_STOP', 'DYN_MACRO_PLAY1', 'DYN_MACRO_PLAY2']

function midiNames(level: string | null | undefined): string[] {
  if (level !== 'basic' && level !== 'advanced') return []
  const notes = ['MI_C', 'MI_Cs', 'MI_D', 'MI_Ds', 'MI_E', 'MI_F', 'MI_Fs', 'MI_G', 'MI_Gs', 'MI_A', 'MI_As', 'MI_B']
  const out: string[] = []
  for (let oct = 0; oct <= 5; oct++) for (const n of notes) out.push(oct === 0 ? n : `${n}_${oct}`)
  out.push('MI_ALLOFF')
  if (level === 'advanced') {
    out.push(
      'MI_OCT_N2', 'MI_OCT_N1', 'MI_OCT_0', 'MI_OCT_1', 'MI_OCT_2', 'MI_OCT_3', 'MI_OCT_4', 'MI_OCT_5',
      'MI_OCT_6', 'MI_OCT_7', 'MI_OCTD', 'MI_OCTU',
      'MI_TRNS_N6', 'MI_TRNS_N5', 'MI_TRNS_N4', 'MI_TRNS_N3', 'MI_TRNS_N2', 'MI_TRNS_N1', 'MI_TRNS_0',
      'MI_TRNS_1', 'MI_TRNS_2', 'MI_TRNS_3', 'MI_TRNS_4', 'MI_TRNS_5', 'MI_TRNS_6', 'MI_TRNSD', 'MI_TRNSU',
      ...Array.from({ length: 10 }, (_, i) => `MI_VEL_${i + 1}`), 'MI_VELD', 'MI_VELU',
      ...Array.from({ length: 16 }, (_, i) => `MI_CH${i + 1}`), 'MI_CHD', 'MI_CHU',
      'MI_SUS', 'MI_PORT', 'MI_SOST', 'MI_SOFT', 'MI_LEG', 'MI_MOD', 'MI_MODSD', 'MI_MODSU', 'MI_BENDD', 'MI_BENDU',
    )
  }
  return out
}

/** vial-gui の KEYCODES と同じ順番の名前の一覧 */
export function keycodeOrder(ctx: KeyboardKeycodeContext): string[] {
  const L = ctx.layers
  const layers: string[] = ['QK_LAYER_LOCK']
  if (L >= 4) layers.push('FN_MO13', 'FN_MO23')
  for (const fn of ['MO', 'DF', 'PDF', 'TG', 'TT', 'OSL', 'TO']) for (let i = 0; i < L; i++) layers.push(`${fn}(${i})`)
  for (let i = 0; i < Math.min(L, 16); i++) layers.push(`LT${i}(kc)`)

  const userCount = ctx.customKeycodeCount && ctx.customKeycodeCount > 0 ? ctx.customKeycodeCount : 16
  return [
    'KC_NO', 'KC_TRNS',
    ...BASIC_LETTERS, ...BASIC_NUMS, ...BASIC_REST, ...NUMPAD, ...NAV,
    ...SHIFTED, ...ISO,
    ...layers,
    ...BOOT,
    ...OSM_NAMES.map(([n]) => n), ...MOD_MASKED, ...MOD_TAP, ...SPACE_CADET,
    ...QUANTUM, ...BACKLIGHT, ...MEDIA,
    ...Array.from({ length: ctx.tapDanceCount }, (_, i) => `TD(${i})`),
    ...Array.from({ length: ctx.macroCount }, (_, i) => `M${i}`), ...MACRO_BASE,
    ...Array.from({ length: userCount }, (_, i) => `USER${String(i).padStart(2, '0')}`),
    ...Array.from({ length: 256 }, (_, i) => `TD(${i})`),
    ...midiNames(ctx.midi),
  ]
}

/** よく使われる別の書きかた（新しいQMKの名前など）→ .vil の正式な名前 */
export const ALIASES: Record<string, string> = {
  KC_TRANSPARENT: 'KC_TRNS', _______: 'KC_TRNS', XXXXXXX: 'KC_NO',
  KC_NLCK: 'KC_NUMLOCK', KC_NUM: 'KC_NUMLOCK', KC_NUM_LOCK: 'KC_NUMLOCK',
  KC_PSLS: 'KC_KP_SLASH', KC_PAST: 'KC_KP_ASTERISK', KC_PMNS: 'KC_KP_MINUS', KC_PPLS: 'KC_KP_PLUS',
  KC_PENT: 'KC_KP_ENTER', KC_P1: 'KC_KP_1', KC_P2: 'KC_KP_2', KC_P3: 'KC_KP_3', KC_P4: 'KC_KP_4',
  KC_P5: 'KC_KP_5', KC_P6: 'KC_KP_6', KC_P7: 'KC_KP_7', KC_P8: 'KC_KP_8', KC_P9: 'KC_KP_9', KC_P0: 'KC_KP_0',
  KC_PDOT: 'KC_KP_DOT', KC_PEQL: 'KC_KP_EQUAL', KC_PCMM: 'KC_KP_COMMA',
  KC_PSCR: 'KC_PSCREEN', KC_PRINT_SCREEN: 'KC_PSCREEN', KC_SLCK: 'KC_SCROLLLOCK', KC_SCRL: 'KC_SCROLLLOCK',
  KC_SCROLL_LOCK: 'KC_SCROLLLOCK', KC_BRMD: 'KC_SCROLLLOCK', KC_PAUS: 'KC_PAUSE', KC_BRK: 'KC_PAUSE',
  KC_BRMU: 'KC_PAUSE', KC_INS: 'KC_INSERT', KC_DEL: 'KC_DELETE', KC_PGDN: 'KC_PGDOWN', KC_PAGE_UP: 'KC_PGUP',
  KC_PAGE_DOWN: 'KC_PGDOWN', KC_RGHT: 'KC_RIGHT',
  KC_ENT: 'KC_ENTER', KC_ESC: 'KC_ESCAPE', KC_BSPC: 'KC_BSPACE', KC_BACKSPACE: 'KC_BSPACE', KC_SPC: 'KC_SPACE',
  KC_MINS: 'KC_MINUS', KC_EQL: 'KC_EQUAL', KC_LBRC: 'KC_LBRACKET', KC_LEFT_BRACKET: 'KC_LBRACKET',
  KC_RBRC: 'KC_RBRACKET', KC_RIGHT_BRACKET: 'KC_RBRACKET', KC_BSLS: 'KC_BSLASH', KC_BACKSLASH: 'KC_BSLASH',
  KC_SCLN: 'KC_SCOLON', KC_SEMICOLON: 'KC_SCOLON', KC_QUOT: 'KC_QUOTE', KC_GRV: 'KC_GRAVE', KC_ZKHK: 'KC_GRAVE',
  KC_COMM: 'KC_COMMA', KC_SLSH: 'KC_SLASH', KC_CLCK: 'KC_CAPSLOCK', KC_CAPS: 'KC_CAPSLOCK',
  KC_CAPS_LOCK: 'KC_CAPSLOCK', KC_APP: 'KC_APPLICATION',
  KC_LCTL: 'KC_LCTRL', KC_LEFT_CTRL: 'KC_LCTRL', KC_LSFT: 'KC_LSHIFT', KC_LEFT_SHIFT: 'KC_LSHIFT',
  KC_LOPT: 'KC_LALT', KC_LEFT_ALT: 'KC_LALT', KC_LCMD: 'KC_LGUI', KC_LWIN: 'KC_LGUI', KC_LEFT_GUI: 'KC_LGUI',
  KC_RCTL: 'KC_RCTRL', KC_RIGHT_CTRL: 'KC_RCTRL', KC_RSFT: 'KC_RSHIFT', KC_RIGHT_SHIFT: 'KC_RSHIFT',
  KC_ALGR: 'KC_RALT', KC_ROPT: 'KC_RALT', KC_RIGHT_ALT: 'KC_RALT', KC_RCMD: 'KC_RGUI', KC_RWIN: 'KC_RGUI',
  KC_RIGHT_GUI: 'KC_RGUI',
  KC_NUHS: 'KC_NONUS_HASH', KC_NUBS: 'KC_NONUS_BSLASH', KC_INT1: 'KC_RO', KC_INT2: 'KC_KANA', KC_INT3: 'KC_JYEN',
  KC_INT4: 'KC_HENK', KC_INT5: 'KC_MHEN', KC_HAEN: 'KC_LANG1', KC_HANJ: 'KC_LANG2', KC_LNG1: 'KC_LANG1',
  KC_LNG2: 'KC_LANG2',
  RESET: 'QK_BOOT', QK_BOOTLOADER: 'QK_BOOT', EE_CLR: 'QK_CLEAR_EEPROM',
  CW_TOGG: 'QK_CAPS_WORD_TOGGLE', QK_REP: 'QK_REPEAT_KEY', QK_AREP: 'QK_ALT_REPEAT_KEY', QK_LLCK: 'QK_LAYER_LOCK',
  KC_SYSTEM_POWER: 'KC_PWR', KC_SYSTEM_SLEEP: 'KC_SLEP', KC_SYSTEM_WAKE: 'KC_WAKE', KC_EXECUTE: 'KC_EXEC',
  KC_SELECT: 'KC_SLCT', KC_AGAIN: 'KC_AGIN', KC_PASTE: 'KC_PSTE', KC_CALCULATOR: 'KC_CALC',
  KC_MEDIA_SELECT: 'KC_MSEL', KC_MY_COMPUTER: 'KC_MYCM', KC_WWW_SEARCH: 'KC_WSCH', KC_WWW_HOME: 'KC_WHOM',
  KC_WWW_BACK: 'KC_WBAK', KC_WWW_FORWARD: 'KC_WFWD', KC_WWW_STOP: 'KC_WSTP', KC_WWW_REFRESH: 'KC_WREF',
  KC_WWW_FAVORITES: 'KC_WFAV', KC_BRIGHTNESS_UP: 'KC_BRIU', KC_BRIGHTNESS_DOWN: 'KC_BRID',
  KC_MEDIA_PREV_TRACK: 'KC_MPRV', KC_MEDIA_NEXT_TRACK: 'KC_MNXT', KC_AUDIO_MUTE: 'KC_MUTE',
  KC_AUDIO_VOL_DOWN: 'KC_VOLD', KC_AUDIO_VOL_UP: 'KC_VOLU', KC_MEDIA_STOP: 'KC_MSTP',
  KC_MEDIA_PLAY_PAUSE: 'KC_MPLY', KC_MEDIA_REWIND: 'KC_MRWD', KC_MEDIA_FAST_FORWARD: 'KC_MFFD',
  KC_MEDIA_EJECT: 'KC_EJCT',
  KC_MS_UP: 'KC_MS_U', KC_MS_DOWN: 'KC_MS_D', KC_MS_LEFT: 'KC_MS_L', KC_MS_RIGHT: 'KC_MS_R',
  KC_MS_BTN1: 'KC_BTN1', KC_MS_BTN2: 'KC_BTN2', KC_MS_BTN3: 'KC_BTN3', KC_MS_BTN4: 'KC_BTN4', KC_MS_BTN5: 'KC_BTN5',
  KC_MS_WH_UP: 'KC_WH_U', KC_MS_WH_DOWN: 'KC_WH_D', KC_MS_WH_LEFT: 'KC_WH_L', KC_MS_WH_RIGHT: 'KC_WH_R',
  MS_UP: 'KC_MS_U', MS_DOWN: 'KC_MS_D', MS_LEFT: 'KC_MS_L', MS_RGHT: 'KC_MS_R', MS_BTN1: 'KC_BTN1',
  MS_BTN2: 'KC_BTN2', MS_BTN3: 'KC_BTN3', MS_WHLU: 'KC_WH_U', MS_WHLD: 'KC_WH_D', MS_WHLL: 'KC_WH_L', MS_WHLR: 'KC_WH_R',
  KC_MS_ACCEL0: 'KC_ACL0', KC_MS_ACCEL1: 'KC_ACL1', KC_MS_ACCEL2: 'KC_ACL2',
  KC_LOCKING_CAPS: 'KC_LCAP', KC_LOCKING_NUM: 'KC_LNUM', KC_LOCKING_SCROLL: 'KC_LSCR',
  DM_REC1: 'DYN_REC_START1', DM_REC2: 'DYN_REC_START2', DM_RSTP: 'DYN_REC_STOP', DM_PLY1: 'DYN_MACRO_PLAY1',
  DM_PLY2: 'DYN_MACRO_PLAY2',
  CL_SWAP: 'MAGIC_SWAP_CONTROL_CAPSLOCK', CL_NORM: 'MAGIC_UNSWAP_CONTROL_CAPSLOCK', CL_CTRL: 'MAGIC_CAPSLOCK_TO_CONTROL',
  CL_CAPS: 'MAGIC_UNCAPSLOCK_TO_CONTROL', LCG_SWP: 'MAGIC_SWAP_LCTL_LGUI', LCG_NRM: 'MAGIC_UNSWAP_LCTL_LGUI',
  RCG_SWP: 'MAGIC_SWAP_RCTL_RGUI', RCG_NRM: 'MAGIC_UNSWAP_RCTL_RGUI', CG_SWAP: 'MAGIC_SWAP_CTL_GUI',
  CG_NORM: 'MAGIC_UNSWAP_CTL_GUI', CG_TOGG: 'MAGIC_TOGGLE_CTL_GUI', LAG_SWP: 'MAGIC_SWAP_LALT_LGUI',
  LAG_NRM: 'MAGIC_UNSWAP_LALT_LGUI', RAG_SWP: 'MAGIC_SWAP_RALT_RGUI', RAG_NRM: 'MAGIC_UNSWAP_RALT_RGUI',
  AG_SWAP: 'MAGIC_SWAP_ALT_GUI', AG_NORM: 'MAGIC_UNSWAP_ALT_GUI', AG_TOGG: 'MAGIC_TOGGLE_ALT_GUI',
  GUI_OFF: 'MAGIC_NO_GUI', GUI_ON: 'MAGIC_UNNO_GUI', GUI_TOGG: 'MAGIC_TOGGLE_GUI', GE_SWAP: 'MAGIC_SWAP_GRAVE_ESC',
  GE_NORM: 'MAGIC_UNSWAP_GRAVE_ESC', BS_SWAP: 'MAGIC_SWAP_BACKSLASH_BACKSPACE', BS_NORM: 'MAGIC_UNSWAP_BACKSLASH_BACKSPACE',
  NK_ON: 'MAGIC_HOST_NKRO', NK_OFF: 'MAGIC_UNHOST_NKRO', NK_TOGG: 'MAGIC_TOGGLE_NKRO',
  EH_LEFT: 'MAGIC_EE_HANDS_LEFT', EH_RGHT: 'MAGIC_EE_HANDS_RIGHT',
  CK_TOGG: 'CLICKY_TOGGLE', CK_UP: 'CLICKY_UP', CK_DOWN: 'CLICKY_DOWN', CK_RST: 'CLICKY_RESET',
  'LCS(kc)': 'C_S(kc)', 'LSG(kc)': 'SGUI(kc)', 'LCS_T(kc)': 'C_S_T(kc)', 'LSG_T(kc)': 'SGUI_T(kc)',
}
const MASK_ALIAS: Record<string, string> = {
  LCS: 'C_S', LSG: 'SGUI', LCS_T: 'C_S_T', LSG_T: 'SGUI_T', LCMD: 'LGUI', LWIN: 'LGUI', LOPT: 'LALT',
  RCMD: 'RGUI', RWIN: 'RGUI', ROPT: 'RALT', ALGR: 'RALT', MT_LCTL: 'LCTL_T',
}

/** キーボードごとの変換係 */
export class KeycodeCodec {
  readonly protocol: number
  private kc: Readonly<Record<string, number>>
  private masked: ReadonlySet<number>
  private raw = new Map<number, string>()
  /** このデバイスでは使えない名前（v5 の仮の番号）。えらべないし、読みこまない */
  private unavailable: ReadonlySet<string>

  constructor(ctx: KeyboardKeycodeContext) {
    this.protocol = ctx.vialProtocol
    const t = tableFor(ctx.vialProtocol)
    this.kc = t.kc
    this.masked = t.masked
    this.unavailable = ctx.vialProtocol === 6 ? new Set() : V5_PLACEHOLDERS
    for (const name of keycodeOrder(ctx)) {
      const v = this.kc[name]
      if (v === undefined) throw new Error(`キーコード表にない名前: ${name}`)
      this.raw.set(v, name) // あとから入れたほうが勝つ（本家と同じ）
    }
  }

  /** 番号 → .vil の名前（本家の Keycode.serialize と同じ） */
  serialize(code: number): string {
    if (!this.masked.has(code & 0xff00)) {
      const n = this.raw.get(code)
      if (n !== undefined) return n
    } else {
      const outer = this.raw.get(code & 0xff00)
      const inner = this.raw.get(code & 0x00ff)
      if (outer !== undefined && inner !== undefined) return outer.split('kc').join(inner)
    }
    return '0x' + code.toString(16)
  }

  /** 名前 → 番号。読めないときは null（本家は 0 にするが、Vary Gear は止めて理由を出す）。
   *  fromFile：.vil を読むとき。本家が書き出す v5 の仮の名前（16bit に入るもの）も、本家と同じ番号で受けとる */
  deserialize(value: string | number, fromFile = false): number | null {
    if (typeof value === 'number') return Number.isInteger(value) && value >= 0 && value <= 0xffff ? value : null
    const s = value.trim()
    if (s.length === 0 || s.length > 64) return null
    const direct = this.lookup(s, fromFile)
    if (direct !== null) return direct
    if (/^0x[0-9a-fA-F]{1,4}$/.test(s)) return parseInt(s, 16)
    if (/^[0-9]{1,5}$/.test(s)) {
      const n = parseInt(s, 10)
      return n <= 0xffff ? n : null
    }
    // LT(1, KC_A) の書きかた
    const lt = /^LT\(\s*(\d{1,2})\s*,\s*(.+)\)$/.exec(s)
    if (lt) {
      const layer = parseInt(lt[1], 10)
      const inner = this.deserialize(lt[2], fromFile)
      if (layer > 15 || inner === null || inner > 0xff) return null
      return this.kc[`LT${layer}(kc)`] | inner
    }
    // LSFT(KC_A) のような「外(中)」
    const m = /^([A-Z0-9_]+)\((.+)\)$/.exec(s)
    if (m) {
      let outerName = m[1]
      if (MASK_ALIAS[outerName]) outerName = MASK_ALIAS[outerName]
      const outer = this.kc[`${outerName}(kc)`]
      if (outer === undefined) return null
      const inner = this.deserialize(m[2], fromFile)
      if (inner === null) return null
      // 中に修飾つきが来たら（LSFT(LCTL(KC_A))）、修飾を重ねる
      if (inner > 0xff) {
        const innerMods = inner & 0x1f00
        const innerKey = inner & 0xff
        if ((inner & 0xe000) !== 0 || (outer & 0xe000) !== 0) return null
        return (outer | innerMods) | innerKey
      }
      return outer | inner
    }
    return null
  }

  private lookup(name: string, fromFile = false): number | null {
    let n = name
    if (ALIASES[n]) n = ALIASES[n]
    if (this.unavailable.has(n) && !fromFile) return null
    const v = this.kc[n]
    if (v !== undefined && !n.endsWith('(kc)') && v >= 0 && v <= 0xffff) return v
    return null
  }

  /** 正式な名前にそろえる（KC_LBRC → KC_LBRACKET など） */
  normalize(value: string | number): string | null {
    const c = this.deserialize(value)
    return c === null ? null : this.serialize(c)
  }

  /** 名前 → 番号（このデバイスで使えない名前は undefined） */
  value(name: string): number | undefined {
    if (this.unavailable.has(name)) return undefined
    const v = this.kc[name]
    return v !== undefined && v >= 0 && v <= 0xffff ? v : undefined
  }

  /** v5 の仮の番号の名前か */
  isPlaceholder(name: string): boolean {
    return this.unavailable.has(name)
  }

  /** このデバイスで、この名前のキーを使えるか */
  available(name: string): boolean {
    return this.value(name) !== undefined
  }
}

/** v5 の表にだけある仮の番号（本家 vial-gui がビルドを通すために置いたもの。v5 のデバイスでは別の意味になる） */
export const V5_PLACEHOLDERS: ReadonlySet<string> = new Set([
  'RM_ON', 'RM_OFF', 'RM_TOGG', 'RM_NEXT', 'RM_PREV', 'RM_HUEU', 'RM_HUED', 'RM_SATU', 'RM_SATD', 'RM_VALU', 'RM_VALD',
  'RM_SPDU', 'RM_SPDD', 'QK_REBOOT', 'QK_CAPS_WORD_TOGGLE', 'QK_LAYER_LOCK', 'QK_PERSISTENT_DEF_LAYER',
  'QK_REPEAT_KEY', 'QK_ALT_REPEAT_KEY', 'MAGIC_TOGGLE_GUI',
  ...Array.from({ length: 32 }, (_, i) => `PDF(${i})`),
])

export { KC_V5, KC_V6 }
