// SPDX-License-Identifier: GPL-2.0-or-later
// キーコードの番号の表（Vialプロトコル6以上＝v6、5以下＝v5）。
// vial-gui の keycodes_v5.py / keycodes_v6.py（GPL-2.0-or-later）を写したもの。
// 照らし合わせ：docs/vial-protocol-notes.md

/** v5 と v6 で番号が同じもの */
const SHARED: Record<string, number> = {
  MOD_LCTL: 0x01, MOD_LSFT: 0x02, MOD_LALT: 0x04, MOD_LGUI: 0x08,
  MOD_RCTL: 0x11, MOD_RSFT: 0x12, MOD_RALT: 0x14, MOD_RGUI: 0x18,
  MOD_HYPR: 0xf, MOD_MEH: 0x7,
  QK_LAYER_TAP: 0x4000, QK_TAP_DANCE: 0x5700, ON_PRESS: 1,
  QK_LCTL: 0x0100, QK_LSFT: 0x0200, QK_LALT: 0x0400, QK_LGUI: 0x0800,
  QK_RCTL: 0x1100, QK_RSFT: 0x1200, QK_RALT: 0x1400, QK_RGUI: 0x1800,
  'C_S(kc)': 0x300, 'HYPR(kc)': 0xf00, 'LALT(kc)': 0x400, 'LCA(kc)': 0x500, 'LAG(kc)': 0xc00,
  'LCAG(kc)': 0xd00, 'LCG(kc)': 0x900, 'LCTL(kc)': 0x100, 'LGUI(kc)': 0x800, 'LSA(kc)': 0x600,
  'LSFT(kc)': 0x200, 'MEH(kc)': 0x700, 'RALT(kc)': 0x1400, 'RCG(kc)': 0x1900, 'RCTL(kc)': 0x1100,
  'RGUI(kc)': 0x1800, 'RSFT(kc)': 0x1200, 'SGUI(kc)': 0xa00,
  KC_NO: 0x00, KC_TRNS: 0x01,
  KC_NUMLOCK: 0x53, KC_KP_SLASH: 0x54, KC_KP_ASTERISK: 0x55, KC_KP_MINUS: 0x56, KC_KP_PLUS: 0x57,
  KC_KP_ENTER: 0x58, KC_KP_1: 0x59, KC_KP_2: 0x5a, KC_KP_3: 0x5b, KC_KP_4: 0x5c, KC_KP_5: 0x5d,
  KC_KP_6: 0x5e, KC_KP_7: 0x5f, KC_KP_8: 0x60, KC_KP_9: 0x61, KC_KP_0: 0x62, KC_KP_DOT: 0x63,
  KC_KP_EQUAL: 0x67, KC_KP_COMMA: 0x85,
  KC_PSCREEN: 0x46, KC_SCROLLLOCK: 0x47, KC_PAUSE: 0x48, KC_INSERT: 0x49, KC_HOME: 0x4a, KC_PGUP: 0x4b,
  KC_DELETE: 0x4c, KC_END: 0x4d, KC_PGDOWN: 0x4e, KC_RIGHT: 0x4f, KC_LEFT: 0x50, KC_DOWN: 0x51, KC_UP: 0x52,
  KC_A: 0x04, KC_B: 0x05, KC_C: 0x06, KC_D: 0x07, KC_E: 0x08, KC_F: 0x09, KC_G: 0x0a, KC_H: 0x0b,
  KC_I: 0x0c, KC_J: 0x0d, KC_K: 0x0e, KC_L: 0x0f, KC_M: 0x10, KC_N: 0x11, KC_O: 0x12, KC_P: 0x13,
  KC_Q: 0x14, KC_R: 0x15, KC_S: 0x16, KC_T: 0x17, KC_U: 0x18, KC_V: 0x19, KC_W: 0x1a, KC_X: 0x1b,
  KC_Y: 0x1c, KC_Z: 0x1d,
  KC_1: 0x1e, KC_2: 0x1f, KC_3: 0x20, KC_4: 0x21, KC_5: 0x22, KC_6: 0x23, KC_7: 0x24, KC_8: 0x25,
  KC_9: 0x26, KC_0: 0x27,
  KC_ENTER: 0x28, KC_ESCAPE: 0x29, KC_BSPACE: 0x2a, KC_TAB: 0x2b, KC_SPACE: 0x2c, KC_MINUS: 0x2d,
  KC_EQUAL: 0x2e, KC_LBRACKET: 0x2f, KC_RBRACKET: 0x30, KC_BSLASH: 0x31, KC_SCOLON: 0x33, KC_QUOTE: 0x34,
  KC_GRAVE: 0x35, KC_COMMA: 0x36, KC_DOT: 0x37, KC_SLASH: 0x38, KC_CAPSLOCK: 0x39,
  KC_F1: 0x3a, KC_F2: 0x3b, KC_F3: 0x3c, KC_F4: 0x3d, KC_F5: 0x3e, KC_F6: 0x3f, KC_F7: 0x40, KC_F8: 0x41,
  KC_F9: 0x42, KC_F10: 0x43, KC_F11: 0x44, KC_F12: 0x45,
  KC_APPLICATION: 0x65,
  KC_LCTRL: 0xe0, KC_LSHIFT: 0xe1, KC_LALT: 0xe2, KC_LGUI: 0xe3, KC_RCTRL: 0xe4, KC_RSHIFT: 0xe5,
  KC_RALT: 0xe6, KC_RGUI: 0xe7,
  KC_TILD: 0x235, KC_EXLM: 0x21e, KC_AT: 0x21f, KC_HASH: 0x220, KC_DLR: 0x221, KC_PERC: 0x222,
  KC_CIRC: 0x223, KC_AMPR: 0x224, KC_ASTR: 0x225, KC_LPRN: 0x226, KC_RPRN: 0x227, KC_UNDS: 0x22d,
  KC_PLUS: 0x22e, KC_LCBR: 0x22f, KC_RCBR: 0x230, KC_LT: 0x236, KC_GT: 0x237, KC_COLN: 0x233,
  KC_PIPE: 0x231, KC_QUES: 0x238, KC_DQUO: 0x234,
  KC_NONUS_HASH: 0x32, KC_NONUS_BSLASH: 0x64, KC_RO: 0x87, KC_KANA: 0x88, KC_JYEN: 0x89, KC_HENK: 0x8a,
  KC_MHEN: 0x8b, KC_LANG1: 0x90, KC_LANG2: 0x91,
  KC_F13: 104, KC_F14: 105, KC_F15: 106, KC_F16: 107, KC_F17: 108, KC_F18: 109, KC_F19: 110, KC_F20: 111,
  KC_F21: 112, KC_F22: 113, KC_F23: 114, KC_F24: 115,
  KC_PWR: 165, KC_SLEP: 166, KC_WAKE: 167, KC_EXEC: 116, KC_HELP: 117, KC_SLCT: 119, KC_STOP: 120,
  KC_AGIN: 121, KC_UNDO: 122, KC_CUT: 123, KC_COPY: 124, KC_PSTE: 125, KC_FIND: 126,
  KC_CALC: 178, KC_MAIL: 177, KC_MSEL: 175, KC_MYCM: 179, KC_WSCH: 180, KC_WHOM: 181, KC_WBAK: 182,
  KC_WFWD: 183, KC_WSTP: 184, KC_WREF: 185, KC_WFAV: 186, KC_BRIU: 189, KC_BRID: 190,
  KC_MPRV: 172, KC_MNXT: 171, KC_MUTE: 168, KC_VOLD: 170, KC_VOLU: 169, KC__VOLDOWN: 129, KC__VOLUP: 128,
  KC_MSTP: 173, KC_MPLY: 174, KC_MRWD: 188, KC_MFFD: 187, KC_EJCT: 176,
  KC_LCAP: 130, KC_LNUM: 131, KC_LSCR: 132,
}

const MIDI_NAMES = [
  'MI_C', 'MI_Cs', 'MI_D', 'MI_Ds', 'MI_E', 'MI_F', 'MI_Fs', 'MI_G', 'MI_Gs', 'MI_A', 'MI_As', 'MI_B',
]

function midiBlock(base: number, alloffs: number, advBase: number): Record<string, number> {
  // MI_C .. MI_B_5 は連番（72個）。そのあと OCT/TRNS/VEL/CH は連番、MI_ALLOFF と SUS 以降は別
  const out: Record<string, number> = {}
  let n = base
  for (let oct = 0; oct <= 5; oct++) {
    for (const nm of MIDI_NAMES) out[oct === 0 ? nm : `${nm}_${oct}`] = n++
  }
  out.MI_ALLOFF = alloffs
  const adv = [
    'MI_OCT_N2', 'MI_OCT_N1', 'MI_OCT_0', 'MI_OCT_1', 'MI_OCT_2', 'MI_OCT_3', 'MI_OCT_4', 'MI_OCT_5',
    'MI_OCT_6', 'MI_OCT_7', 'MI_OCTD', 'MI_OCTU',
    'MI_TRNS_N6', 'MI_TRNS_N5', 'MI_TRNS_N4', 'MI_TRNS_N3', 'MI_TRNS_N2', 'MI_TRNS_N1', 'MI_TRNS_0',
    'MI_TRNS_1', 'MI_TRNS_2', 'MI_TRNS_3', 'MI_TRNS_4', 'MI_TRNS_5', 'MI_TRNS_6', 'MI_TRNSD', 'MI_TRNSU',
  ]
  n = advBase
  for (const nm of adv) out[nm] = n++
  return out
}

function v6(): Record<string, number> {
  const kc: Record<string, number> = {
    ...SHARED,
    QK_TO: 0x5200, QK_MOMENTARY: 0x5220, QK_DEF_LAYER: 0x5240, QK_PERSISTENT_DEF_LAYER: 0x52e0,
    QK_TOGGLE_LAYER: 0x5260, QK_ONE_SHOT_LAYER: 0x5280, QK_ONE_SHOT_MOD: 0x52a0,
    QK_LAYER_TAP_TOGGLE: 0x52c0, QK_LAYER_MOD: 0x5000, QK_MOD_TAP: 0x2000, QK_MACRO: 0x7700,
    'ALL_T(kc)': 0x2f00, 'C_S_T(kc)': 0x2300, 'LALT_T(kc)': 0x2400, 'LCA_T(kc)': 0x2500, 'LAG_T(kc)': 0x2c00,
    'LCAG_T(kc)': 0x2d00, 'LCG_T(kc)': 0x2900, 'LCTL_T(kc)': 0x2100, 'LGUI_T(kc)': 0x2800, 'LSA_T(kc)': 0x2600,
    'LSFT_T(kc)': 0x2200, 'MEH_T(kc)': 0x2700, 'RALT_T(kc)': 0x3400, 'RCAG_T(kc)': 0x3d00, 'RCG_T(kc)': 0x3900,
    'RCTL_T(kc)': 0x3100, 'RGUI_T(kc)': 0x3800, 'RSFT_T(kc)': 0x3200, 'SGUI_T(kc)': 0x2a00,
    KC_GESC: 0x7c16, KC_LSPO: 0x7c1a, KC_RSPC: 0x7c1b, KC_LCPO: 0x7c18, KC_RCPC: 0x7c19, KC_LAPO: 0x7c1c,
    KC_RAPC: 0x7c1d, KC_SFTENT: 0x7c1e,
    MAGIC_SWAP_CONTROL_CAPSLOCK: 0x7000, MAGIC_UNSWAP_CONTROL_CAPSLOCK: 0x7001, MAGIC_CAPSLOCK_TO_CONTROL: 0x7004,
    MAGIC_UNCAPSLOCK_TO_CONTROL: 0x7003, MAGIC_SWAP_LCTL_LGUI: 0x7017, MAGIC_UNSWAP_LCTL_LGUI: 0x7018,
    MAGIC_SWAP_RCTL_RGUI: 0x7019, MAGIC_UNSWAP_RCTL_RGUI: 0x701a, MAGIC_SWAP_CTL_GUI: 0x701b,
    MAGIC_UNSWAP_CTL_GUI: 0x701c, MAGIC_TOGGLE_CTL_GUI: 0x701d, MAGIC_SWAP_LALT_LGUI: 0x7005,
    MAGIC_UNSWAP_LALT_LGUI: 0x7006, MAGIC_SWAP_RALT_RGUI: 0x7007, MAGIC_UNSWAP_RALT_RGUI: 0x7008,
    MAGIC_SWAP_ALT_GUI: 0x7014, MAGIC_UNSWAP_ALT_GUI: 0x7015, MAGIC_TOGGLE_ALT_GUI: 0x7016, MAGIC_NO_GUI: 0x700a,
    MAGIC_UNNO_GUI: 0x7009, MAGIC_TOGGLE_GUI: 0x700b, MAGIC_SWAP_GRAVE_ESC: 0x700c, MAGIC_UNSWAP_GRAVE_ESC: 0x700d,
    MAGIC_SWAP_BACKSLASH_BACKSPACE: 0x700e, MAGIC_UNSWAP_BACKSLASH_BACKSPACE: 0x700f, MAGIC_HOST_NKRO: 0x7011,
    MAGIC_UNHOST_NKRO: 0x7012, MAGIC_TOGGLE_NKRO: 0x7013, MAGIC_EE_HANDS_LEFT: 0x701e, MAGIC_EE_HANDS_RIGHT: 0x701f,
    AU_ON: 0x7480, AU_OFF: 0x7481, AU_TOG: 0x7482, CLICKY_TOGGLE: 0x748a, CLICKY_UP: 0x748d, CLICKY_DOWN: 0x748e,
    CLICKY_RESET: 0x748f, MU_ON: 0x7490, MU_OFF: 0x7491, MU_TOG: 0x7492, MU_MOD: 0x7493,
    HPT_ON: 0x7c40, HPT_OFF: 0x7c41, HPT_TOG: 0x7c42, HPT_RST: 0x7c43, HPT_FBK: 0x7c44, HPT_BUZ: 0x7c45,
    HPT_MODI: 0x7c46, HPT_MODD: 0x7c47, HPT_CONT: 0x7c48, HPT_CONI: 0x7c49, HPT_COND: 0x7c4a, HPT_DWLI: 0x7c4b,
    HPT_DWLD: 0x7c4c,
    KC_ASDN: 0x7c10, KC_ASUP: 0x7c11, KC_ASRP: 0x7c12, KC_ASON: 0x7c13, KC_ASOFF: 0x7c14, KC_ASTG: 0x7c15,
    CMB_ON: 0x7c50, CMB_OFF: 0x7c51, CMB_TOG: 0x7c52,
    BL_TOGG: 0x7802, BL_STEP: 0x7805, BL_BRTG: 0x7806, BL_ON: 0x7800, BL_OFF: 0x7801, BL_INC: 0x7804, BL_DEC: 0x7803,
    RGB_TOG: 0x7820, RGB_MOD: 0x7821, RGB_RMOD: 0x7822, RGB_HUI: 0x7823, RGB_HUD: 0x7824, RGB_SAI: 0x7825,
    RGB_SAD: 0x7826, RGB_VAI: 0x7827, RGB_VAD: 0x7828, RGB_SPI: 0x7829, RGB_SPD: 0x782a, RGB_M_P: 0x782b,
    RGB_M_B: 0x782c, RGB_M_R: 0x782d, RGB_M_SW: 0x782e, RGB_M_SN: 0x782f, RGB_M_K: 0x7830, RGB_M_X: 0x7831,
    RGB_M_G: 0x7832, RGB_M_T: 0x7833,
    KC_MS_U: 0xcd, KC_MS_D: 0xce, KC_MS_L: 0xcf, KC_MS_R: 0xd0, KC_BTN1: 0xd1, KC_BTN2: 0xd2, KC_BTN3: 0xd3,
    KC_BTN4: 0xd4, KC_BTN5: 0xd5, KC_WH_U: 0xd9, KC_WH_D: 0xda, KC_WH_L: 0xdb, KC_WH_R: 0xdc, KC_ACL0: 0xdd,
    KC_ACL1: 0xde, KC_ACL2: 0xdf,
    DYN_REC_START1: 0x7c53, DYN_REC_START2: 0x7c54, DYN_REC_STOP: 0x7c55, DYN_MACRO_PLAY1: 0x7c56,
    DYN_MACRO_PLAY2: 0x7c57,
    ...midiBlock(0x7103, 0x7185, 0x714b),
    MI_VEL_1: 0x7167, MI_VEL_2: 0x7168, MI_VEL_3: 0x7169, MI_VEL_4: 0x716a, MI_VEL_5: 0x716b, MI_VEL_6: 0x716c,
    MI_VEL_7: 0x716d, MI_VEL_8: 0x716e, MI_VEL_9: 0x716f, MI_VEL_10: 0x7170, MI_VELD: 0x7171, MI_VELU: 0x7172,
    MI_SUS: 0x7186, MI_PORT: 0x7187, MI_SOST: 0x7188, MI_SOFT: 0x7189, MI_LEG: 0x718a, MI_MOD: 0x718b,
    MI_MODSD: 0x718c, MI_MODSU: 0x718d, MI_BENDD: 0x718e, MI_BENDU: 0x718f,
    QK_BOOT: 0x7c00, QK_REBOOT: 0x7c01, QK_CLEAR_EEPROM: 0x7c03, QK_CAPS_WORD_TOGGLE: 0x7c73,
    FN_MO13: 0x7c77, FN_MO23: 0x7c78, QK_REPEAT_KEY: 0x7c79, QK_ALT_REPEAT_KEY: 0x7c7a, QK_LAYER_LOCK: 0x7c7b,
    QK_KB: 0x7e00, QMK_LM_SHIFT: 5, QMK_LM_MASK: 0x1f,
    RM_ON: 0x7840, RM_OFF: 0x7841, RM_TOGG: 0x7842, RM_NEXT: 0x7843, RM_PREV: 0x7844, RM_HUEU: 0x7845,
    RM_HUED: 0x7846, RM_SATU: 0x7847, RM_SATD: 0x7848, RM_VALU: 0x7849, RM_VALD: 0x784a, RM_SPDU: 0x784b,
    RM_SPDD: 0x784c,
  }
  // MIDI CH は連番
  for (let i = 1; i <= 16; i++) kc[`MI_CH${i}`] = 0x7173 + i - 1
  kc.MI_CHD = 0x7183
  kc.MI_CHU = 0x7184
  addOSM(kc, 0x52a0)
  for (let x = 0; x < 256; x++) {
    kc[`M${x}`] = kc.QK_MACRO + x
    kc[`TD(${x})`] = kc.QK_TAP_DANCE + x
  }
  for (let x = 0; x < 32; x++) {
    kc[`MO(${x})`] = kc.QK_MOMENTARY + x
    kc[`DF(${x})`] = kc.QK_DEF_LAYER + x
    kc[`TG(${x})`] = kc.QK_TOGGLE_LAYER + x
    kc[`TT(${x})`] = kc.QK_LAYER_TAP_TOGGLE + x
    kc[`OSL(${x})`] = kc.QK_ONE_SHOT_LAYER + x
    kc[`TO(${x})`] = kc.QK_TO + x
    kc[`PDF(${x})`] = kc.QK_PERSISTENT_DEF_LAYER + x
  }
  for (let x = 0; x < 16; x++) kc[`LT${x}(kc)`] = kc.QK_LAYER_TAP | ((x & 0xf) << 8)
  for (let x = 0; x < 64; x++) kc[`USER${String(x).padStart(2, '0')}`] = kc.QK_KB + x
  return kc
}

function v5(): Record<string, number> {
  const kc: Record<string, number> = {
    ...SHARED,
    QK_TO: 0x5000, QK_MOMENTARY: 0x5100, QK_DEF_LAYER: 0x5200, QK_TOGGLE_LAYER: 0x5300,
    QK_ONE_SHOT_LAYER: 0x5400, QK_ONE_SHOT_MOD: 0x5500, QK_LAYER_TAP_TOGGLE: 0x5800, QK_LAYER_MOD: 0x5900,
    QK_MOD_TAP: 0x6000,
    'ALL_T(kc)': 0x6f00, 'C_S_T(kc)': 0x6300, 'LALT_T(kc)': 0x6400, 'LCA_T(kc)': 0x6500, 'LAG_T(kc)': 0x6c00,
    'LCAG_T(kc)': 0x6d00, 'LCG_T(kc)': 0x6900, 'LCTL_T(kc)': 0x6100, 'LGUI_T(kc)': 0x6800, 'LSA_T(kc)': 0x6600,
    'LSFT_T(kc)': 0x6200, 'MEH_T(kc)': 0x6700, 'RALT_T(kc)': 0x7400, 'RCAG_T(kc)': 0x7d00, 'RCG_T(kc)': 0x7900,
    'RCTL_T(kc)': 0x7100, 'RGUI_T(kc)': 0x7800, 'RSFT_T(kc)': 0x7200, 'SGUI_T(kc)': 0x6a00,
    KC_GESC: 0x5c16, KC_LSPO: 0x5cd7, KC_RSPC: 0x5cd8, KC_LCPO: 0x5cf3, KC_RCPC: 0x5cf4, KC_LAPO: 0x5cf5,
    KC_RAPC: 0x5cf6, KC_SFTENT: 0x5cd9,
    MAGIC_SWAP_CONTROL_CAPSLOCK: 23554, MAGIC_UNSWAP_CONTROL_CAPSLOCK: 23563, MAGIC_CAPSLOCK_TO_CONTROL: 23555,
    MAGIC_UNCAPSLOCK_TO_CONTROL: 23564, MAGIC_SWAP_LCTL_LGUI: 23802, MAGIC_UNSWAP_LCTL_LGUI: 23804,
    MAGIC_SWAP_RCTL_RGUI: 23803, MAGIC_UNSWAP_RCTL_RGUI: 23805, MAGIC_SWAP_CTL_GUI: 23806,
    MAGIC_UNSWAP_CTL_GUI: 23807, MAGIC_TOGGLE_CTL_GUI: 23808, MAGIC_SWAP_LALT_LGUI: 23556,
    MAGIC_UNSWAP_LALT_LGUI: 23565, MAGIC_SWAP_RALT_RGUI: 23557, MAGIC_UNSWAP_RALT_RGUI: 23566,
    MAGIC_SWAP_ALT_GUI: 23562, MAGIC_UNSWAP_ALT_GUI: 23571, MAGIC_TOGGLE_ALT_GUI: 23573, MAGIC_NO_GUI: 23558,
    MAGIC_UNNO_GUI: 23567, MAGIC_SWAP_GRAVE_ESC: 23559, MAGIC_UNSWAP_GRAVE_ESC: 23568,
    MAGIC_SWAP_BACKSLASH_BACKSPACE: 23560, MAGIC_UNSWAP_BACKSLASH_BACKSPACE: 23569, MAGIC_HOST_NKRO: 23561,
    MAGIC_UNHOST_NKRO: 23570, MAGIC_TOGGLE_NKRO: 23572, MAGIC_EE_HANDS_LEFT: 23809, MAGIC_EE_HANDS_RIGHT: 23810,
    AU_ON: 0x5c1d, AU_OFF: 0x5c1e, AU_TOG: 0x5c1f, CLICKY_TOGGLE: 0x5c20, CLICKY_UP: 0x5c23, CLICKY_DOWN: 0x5c24,
    CLICKY_RESET: 0x5c25, MU_ON: 0x5c26, MU_OFF: 0x5c27, MU_TOG: 0x5c28, MU_MOD: 0x5c29,
    HPT_ON: 0x5ce6, HPT_OFF: 0x5ce7, HPT_TOG: 0x5ce8, HPT_RST: 0x5ce9, HPT_FBK: 0x5cea, HPT_BUZ: 0x5ceb,
    HPT_MODI: 0x5cec, HPT_MODD: 0x5ced, HPT_CONT: 0x5cee, HPT_CONI: 0x5cef, HPT_COND: 0x5cf0, HPT_DWLI: 0x5cf1,
    HPT_DWLD: 0x5cf2,
    KC_ASDN: 0x5c18, KC_ASUP: 0x5c17, KC_ASRP: 0x5c19, KC_ASON: 0x5c1b, KC_ASOFF: 0x5c1c, KC_ASTG: 0x5c1a,
    CMB_ON: 0x5cf7, CMB_OFF: 0x5cf8, CMB_TOG: 0x5cf9,
    BL_TOGG: 23743, BL_STEP: 23744, BL_BRTG: 23745, BL_ON: 23739, BL_OFF: 23740, BL_INC: 23742, BL_DEC: 23741,
    RGB_TOG: 23746, RGB_MOD: 23747, RGB_RMOD: 23748, RGB_HUI: 23749, RGB_HUD: 23750, RGB_SAI: 23751,
    RGB_SAD: 23752, RGB_VAI: 23753, RGB_VAD: 23754, RGB_SPI: 23755, RGB_SPD: 23756, RGB_M_P: 23757,
    RGB_M_B: 23758, RGB_M_R: 23759, RGB_M_SW: 23760, RGB_M_SN: 23761, RGB_M_K: 23762, RGB_M_X: 23763,
    RGB_M_G: 23764, RGB_M_T: 23765,
    KC_MS_U: 240, KC_MS_D: 241, KC_MS_L: 242, KC_MS_R: 243, KC_BTN1: 244, KC_BTN2: 245, KC_BTN3: 246,
    KC_BTN4: 247, KC_BTN5: 248, KC_WH_U: 249, KC_WH_D: 250, KC_WH_L: 251, KC_WH_R: 252, KC_ACL0: 253,
    KC_ACL1: 254, KC_ACL2: 255,
    DYN_REC_START1: 0x5d03, DYN_REC_START2: 0x5d04, DYN_REC_STOP: 0x5d05, DYN_MACRO_PLAY1: 0x5d06,
    DYN_MACRO_PLAY2: 0x5d07,
    ...midiBlock(0x5c2f, 0x5cb0, 0x5c77),
    MI_VELD: 0x5c9c, MI_VELU: 0x5c9d,
    MI_SUS: 0x5cb1, MI_PORT: 0x5cb2, MI_SOST: 0x5cb3, MI_SOFT: 0x5cb4, MI_LEG: 0x5cb5, MI_MOD: 0x5cb6,
    MI_MODSD: 0x5cb7, MI_MODSU: 0x5cb8, MI_BENDD: 0x5cb9, MI_BENDU: 0x5cba,
    QK_BOOT: 0x5c00, QK_CLEAR_EEPROM: 0x5cdf, FN_MO13: 0x5f10, FN_MO23: 0x5f11, QK_KB: 0x5f80, QK_MACRO: 0x5f12,
    QMK_LM_SHIFT: 4, QMK_LM_MASK: 0xf,
    // v5 には本当はない番号（vial-gui がビルドを通すために置いた仮の番号）
    RM_ON: 0x9990, RM_OFF: 0x9991, RM_TOGG: 0x9992, RM_NEXT: 0x9993, RM_PREV: 0x9994, RM_HUEU: 0x9995,
    RM_HUED: 0x9996, RM_SATU: 0x9997, RM_SATD: 0x9998, RM_VALU: 0x9999, RM_VALD: 0x999a, RM_SPDU: 0x999b,
    RM_SPDD: 0x999c, QK_REBOOT: 0x999d, QK_CAPS_WORD_TOGGLE: 0x999e, QK_LAYER_LOCK: 0x999f,
    QK_PERSISTENT_DEF_LAYER: 0x999a0, QK_REPEAT_KEY: 0x999c0, QK_ALT_REPEAT_KEY: 0x999c1, MAGIC_TOGGLE_GUI: 0x999c2,
  }
  for (let i = 1; i <= 10; i++) kc[`MI_VEL_${i}`] = 0x5c92 + i - 1
  for (let i = 1; i <= 16; i++) kc[`MI_CH${i}`] = 0x5c9e + i - 1
  kc.MI_CHD = 0x5cae
  kc.MI_CHU = 0x5caf
  addOSM(kc, 0x5500)
  for (let x = 0; x < 256; x++) {
    kc[`M${x}`] = kc.QK_MACRO + x
    kc[`TD(${x})`] = kc.QK_TAP_DANCE + x
  }
  for (let x = 0; x < 32; x++) {
    kc[`MO(${x})`] = kc.QK_MOMENTARY | x
    kc[`DF(${x})`] = kc.QK_DEF_LAYER | x
    kc[`TG(${x})`] = kc.QK_TOGGLE_LAYER | x
    kc[`TT(${x})`] = kc.QK_LAYER_TAP_TOGGLE | x
    kc[`OSL(${x})`] = kc.QK_ONE_SHOT_LAYER | x
    kc[`TO(${x})`] = kc.QK_TO | (1 << 4) | x
    kc[`PDF(${x})`] = kc.QK_PERSISTENT_DEF_LAYER + x
  }
  for (let x = 0; x < 16; x++) kc[`LT${x}(kc)`] = kc.QK_LAYER_TAP | ((x & 0xf) << 8)
  for (let x = 0; x < 64; x++) kc[`USER${String(x).padStart(2, '0')}`] = kc.QK_KB + x
  return kc
}

/** ワンショット修飾（OSM）。下位5ビットが修飾の組み合わせ */
export const OSM_NAMES: [string, number][] = [
  ['OSM(MOD_LSFT)', 0x02], ['OSM(MOD_LCTL)', 0x01], ['OSM(MOD_LALT)', 0x04], ['OSM(MOD_LGUI)', 0x08],
  ['OSM(MOD_RSFT)', 0x12], ['OSM(MOD_RCTL)', 0x11], ['OSM(MOD_RALT)', 0x14], ['OSM(MOD_RGUI)', 0x18],
  ['OSM(MOD_LCTL|MOD_LSFT)', 0x03], ['OSM(MOD_LCTL|MOD_LALT)', 0x05], ['OSM(MOD_LCTL|MOD_LGUI)', 0x09],
  ['OSM(MOD_LSFT|MOD_LALT)', 0x06], ['OSM(MOD_LSFT|MOD_LGUI)', 0x0a], ['OSM(MOD_LALT|MOD_LGUI)', 0x0c],
  ['OSM(MOD_RCTL|MOD_RSFT)', 0x13], ['OSM(MOD_RCTL|MOD_RALT)', 0x15], ['OSM(MOD_RCTL|MOD_RGUI)', 0x19],
  ['OSM(MOD_RSFT|MOD_RALT)', 0x16], ['OSM(MOD_RSFT|MOD_RGUI)', 0x1a], ['OSM(MOD_RALT|MOD_RGUI)', 0x1c],
  ['OSM(MOD_LCTL|MOD_LSFT|MOD_LGUI)', 0x0b], ['OSM(MOD_LCTL|MOD_LALT|MOD_LGUI)', 0x0d],
  ['OSM(MOD_LSFT|MOD_LALT|MOD_LGUI)', 0x0e], ['OSM(MOD_RCTL|MOD_RSFT|MOD_RGUI)', 0x1b],
  ['OSM(MOD_RCTL|MOD_RALT|MOD_RGUI)', 0x1d], ['OSM(MOD_RSFT|MOD_RALT|MOD_RGUI)', 0x1e],
  ['OSM(MOD_MEH)', 0x07], ['OSM(MOD_HYPR)', 0x0f], ['OSM(MOD_RCTL|MOD_RSFT|MOD_RALT)', 0x17],
  ['OSM(MOD_RCTL|MOD_RSFT|MOD_RALT|MOD_RGUI)', 0x1f],
]

function addOSM(kc: Record<string, number>, base: number) {
  for (const [name, mods] of OSM_NAMES) kc[name] = base + mods
}

export const KC_V6: Readonly<Record<string, number>> = v6()
export const KC_V5: Readonly<Record<string, number>> = v5()

function maskedSet(kc: Record<string, number>): Set<number> {
  const s = new Set<number>()
  for (const [name, val] of Object.entries(kc)) if (name.endsWith('(kc)')) s.add(val)
  return s
}
export const MASKED_V6: ReadonlySet<number> = maskedSet(KC_V6)
export const MASKED_V5: ReadonlySet<number> = maskedSet(KC_V5)

export function tableFor(vialProtocol: number) {
  return vialProtocol === 6
    ? { kc: KC_V6, masked: MASKED_V6 }
    : { kc: KC_V5, masked: MASKED_V5 }
}
