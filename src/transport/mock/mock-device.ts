// SPDX-License-Identifier: GPL-2.0-or-later
// 見学用の子「DollyHEX Pad（見学用）」。本物の Vial と同じ返事をする、まねっこのキーボード。
// デバイスがなくても全部の画面をためせるように。テストでも使う。

import type { RawPort } from '../transport'
import { DisconnectedError, MSG_LEN } from '../transport'
import { MOCK_DEF_JSON, MOCK_DEF_XZ_BASE64 } from './mock-def'
import { KeycodeCodec } from '../../core/keycodes/codec'

export const MOCK_UID = '15766335715238466055'
export const MOCK_LAYERS = 4
const ROWS = 4
const COLS = 5
const ENCODERS = 3
const MACRO_COUNT = 4
const MACRO_SIZE = 512

/** 見学用の子が名のる名前。画面には connect.demoName（ことばごと）を出す */
export const MOCK_PRODUCT_NAME = 'DollyHEX Pad（見学用）'

/** 見学用の子の最初の割り当て（.vil と同じ名前で書く） */
const KEYMAP: string[][][] = [
  // 0：クリスタ（Mac）
  [
    ['LGUI(KC_Z)', 'LSFT(LGUI(KC_Z))', 'KC_B', 'KC_E', 'TG(1)'],
    ['KC_SPACE', 'LGUI(KC_S)', 'KC_LBRACKET', 'KC_RBRACKET', 'MO(2)'],
    ['KC_I', 'KC_L', 'KC_M', 'KC_R', 'TO(0)'],
    ['LGUI(KC_C)', 'LGUI(KC_V)', 'KC_DELETE', 'LT1(KC_SPACE)', 'KC_NO'],
  ],
  // 1：CapCut（Mac）
  [
    ['LGUI(KC_B)', 'KC_SPACE', 'KC_I', 'KC_O', 'KC_TRNS'],
    ['LGUI(KC_C)', 'LGUI(KC_V)', 'LGUI(KC_X)', 'LGUI(KC_Z)', 'KC_TRNS'],
    ['KC_LEFT', 'KC_RIGHT', 'KC_UP', 'KC_DOWN', 'KC_TRNS'],
    ['LGUI(KC_S)', 'LSFT(LGUI(KC_Z))', 'KC_DELETE', 'KC_TRNS', 'KC_NO'],
  ],
  // 2：Mac ふだん
  [
    ['LGUI(KC_C)', 'LGUI(KC_V)', 'LGUI(KC_X)', 'LGUI(KC_Z)', 'KC_TRNS'],
    ['LGUI(KC_A)', 'LGUI(KC_F)', 'LGUI(KC_T)', 'LGUI(KC_W)', 'KC_TRNS'],
    ['KC_AUDIO_MUTE', 'KC_AUDIO_VOL_DOWN', 'KC_AUDIO_VOL_UP', 'KC_MEDIA_PLAY_PAUSE', 'KC_TRNS'],
    ['M0', 'LGUI(KC_Q)', 'KC_KP_1', 'KC_1', 'KC_NO'],
  ],
  // 3：Windows
  [
    ['LCTL(KC_C)', 'LCTL(KC_V)', 'LCTL(KC_X)', 'LCTL(KC_Z)', 'KC_TRNS'],
    ['LCTL(KC_A)', 'LCTL(KC_F)', 'LCTL(KC_T)', 'LCTL(KC_W)', 'KC_TRNS'],
    ['KC_LGUI', 'LALT(KC_F4)', 'LCTL(KC_S)', 'LCTL(KC_Y)', 'KC_TRNS'],
    ['KC_NO', 'KC_NO', 'KC_NO', 'KC_NO', 'KC_NO'],
  ],
]

const ENC: string[][][] = [
  [['LGUI(KC_MINUS)', 'LGUI(KC_EQUAL)'], ['KC_LBRACKET', 'KC_RBRACKET'], ['LGUI(KC_Z)', 'LSFT(LGUI(KC_Z))']],
  [['KC_LEFT', 'KC_RIGHT'], ['LGUI(KC_MINUS)', 'LGUI(KC_EQUAL)'], ['KC_TRNS', 'KC_TRNS']],
  [['KC_AUDIO_VOL_DOWN', 'KC_AUDIO_VOL_UP'], ['KC_WH_U', 'KC_WH_D'], ['KC_TRNS', 'KC_TRNS']],
  [['KC_AUDIO_VOL_DOWN', 'KC_AUDIO_VOL_UP'], ['KC_WH_U', 'KC_WH_D'], ['KC_TRNS', 'KC_TRNS']],
]

/** 見学用の子の、Vary Gear 側の最初の情報（レイヤーの名前・OS） */
export const MOCK_EXTRA = {
  layer_names: ['クリスタ', 'CapCut', 'Mac ふだん', 'Windows'],
  layer_os: ['mac', 'mac', 'mac', 'win'],
}

function b64(s: string): Uint8Array {
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export interface MockOptions {
  /** ロック中のふり */
  locked?: boolean
  /** Vial でない子のふり */
  notVial?: boolean
  /** 返事をしないふり（時間切れのテスト） */
  silent?: boolean
  /** この番号のキーを書こうとすると 0 が入るふり（Vial の鍵がかかっているときの QK_BOOT など） */
  storeZeroFor?: number
  /** キーを n 個書いたあと、送れなくなるふり */
  failAfterKeyWrites?: number
}

export class MockKeyboard implements RawPort {
  readonly productName = MOCK_PRODUCT_NAME
  readonly vendorId = 0xd010
  readonly productId = 0x0f00
  readonly defXz = b64(MOCK_DEF_XZ_BASE64)
  readonly defJson = MOCK_DEF_JSON
  keymap = new Uint8Array(MOCK_LAYERS * ROWS * COLS * 2)
  encoders: number[][][] = []
  macro = new Uint8Array(MACRO_SIZE)
  pressed = new Set<string>()
  /** 書きこみの記録（テスト用） */
  writes: string[] = []
  private reply: Uint8Array | null = null
  locked: boolean
  unlockCounter = 0
  unlockInProgress = false
  /** 長押しで鍵があくキー */
  readonly unlockKeys = ['0,0', '0,1']
  private closed = false
  private listeners: (() => void)[] = []

  constructor(private opts: MockOptions = {}) {
    this.locked = !!opts.locked
    const codec = new KeycodeCodec({ vialProtocol: 6, layers: MOCK_LAYERS, macroCount: MACRO_COUNT, tapDanceCount: 4, customKeycodeCount: null })
    const code = (n: string) => {
      const v = codec.deserialize(n)
      if (v === null) throw new Error('mock: ' + n)
      return v
    }
    for (let l = 0; l < MOCK_LAYERS; l++) {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const v = code(KEYMAP[l][r][c])
          const o = ((l * ROWS + r) * COLS + c) * 2
          this.keymap[o] = v >> 8
          this.keymap[o + 1] = v & 0xff
        }
      }
      this.encoders.push(ENC[l].map((e) => [code(e[0]), code(e[1])]))
    }
    // マクロ①には中身を入れておく（画面に出ないことをためすため）
    const secret = new TextEncoder().encode('vg-secret-macro')
    this.macro.set(secret, 0)
  }

  onDisconnect(fn: () => void) {
    this.listeners.push(fn)
  }

  /** 抜いたふり */
  unplug() {
    this.closed = true
    for (const f of this.listeners) f()
  }

  async send(data: Uint8Array): Promise<void> {
    if (this.closed) throw new DisconnectedError()
    if (data[0] === 0x05 && this.opts.failAfterKeyWrites !== undefined &&
      this.writes.filter((w) => w.startsWith('key')).length >= this.opts.failAfterKeyWrites) throw new Error('mock: send failed')
    this.reply = this.opts.silent ? null : this.handle(data)
  }

  async receive(timeoutMs: number): Promise<Uint8Array> {
    if (this.closed) throw new DisconnectedError()
    if (!this.reply) {
      await new Promise((r) => setTimeout(r, Math.min(timeoutMs, 30)))
      const { TimeoutError } = await import('../transport')
      throw new TimeoutError()
    }
    const r = this.reply
    this.reply = null
    return r
  }

  async close() {
    this.closed = true
  }

  private handle(d: Uint8Array): Uint8Array {
    const out = new Uint8Array(MSG_LEN)
    out.set(d)
    const le32 = (v: number, o: number) => { out[o] = v & 0xff; out[o + 1] = (v >> 8) & 0xff; out[o + 2] = (v >> 16) & 0xff; out[o + 3] = (v >>> 24) & 0xff }
    // 本物と同じ：鍵を開けるとちゅうは、Vial の一部の命令だけ聞く。ほかは送った通をそのまま返す
    if (this.unlockInProgress && !(d[0] === 0xfe && [0x00, 0x01, 0x02, 0x05, 0x06, 0x07].includes(d[1]))) return out
    switch (d[0]) {
      case 0x01:
        out[1] = 0; out[2] = 9
        return out
      case 0x02:
        if (d[1] === 0x03 && this.locked) {
          out.fill(0, 2)
        } else if (d[1] === 0x03) {
          // 押されているキーのビット（行ごと、列が5なので1バイト）
          out.fill(0, 2)
          for (const k of this.pressed) {
            const [r, c] = k.split(',').map(Number)
            out[2 + r] |= 1 << c
          }
        }
        return out
      case 0x05: {
        const [, l, r, c] = d
        let [hi, lo] = [d[4], d[5]]
        if (this.opts.storeZeroFor !== undefined && ((hi << 8) | lo) === this.opts.storeZeroFor) [hi, lo] = [0, 0]
        const o = ((l * ROWS + r) * COLS + c) * 2
        if (o + 1 < this.keymap.length) {
          this.keymap[o] = hi
          this.keymap[o + 1] = lo
          this.writes.push(`key ${l} ${r} ${c} ${(hi << 8) | lo}`)
        }
        return out
      }
      case 0x0c:
        out[1] = MACRO_COUNT
        return out
      case 0x0d:
        out[1] = MACRO_SIZE >> 8; out[2] = MACRO_SIZE & 0xff
        return out
      case 0x0e: {
        const off = (d[1] << 8) | d[2]
        out.set(this.macro.slice(off, off + d[3]), 4)
        return out
      }
      case 0x11:
        out[1] = MOCK_LAYERS
        return out
      case 0x12: {
        const off = (d[1] << 8) | d[2]
        out.set(this.keymap.slice(off, off + d[3]), 4)
        return out
      }
      case 0xfe:
        if (this.opts.notVial) {
          out[0] = 0xff
          return out
        }
        return this.vial(d, out, le32)
      default:
        out[0] = 0xff
        return out
    }
  }

  private vial(d: Uint8Array, out: Uint8Array, le32: (v: number, o: number) => void): Uint8Array {
    out.fill(0)
    switch (d[1]) {
      case 0x00: {
        le32(6, 0)
        let u = BigInt(MOCK_UID)
        for (let i = 0; i < 8; i++) { out[4 + i] = Number(u & 0xffn); u >>= 8n }
        return out
      }
      case 0x01:
        le32(this.defXz.length, 0)
        return out
      case 0x02: {
        const block = d[2] | (d[3] << 8)
        out.set(this.defXz.slice(block * 32, block * 32 + 32))
        return out
      }
      case 0x03: {
        const e = this.encoders[d[2]]?.[d[3]] ?? [0, 0]
        out[0] = e[0] >> 8; out[1] = e[0] & 0xff; out[2] = e[1] >> 8; out[3] = e[1] & 0xff
        return out
      }
      case 0x04: {
        const [, , l, i, dir, hi, lo] = d
        if (this.encoders[l]?.[i]) {
          this.encoders[l][i][dir ? 1 : 0] = (hi << 8) | lo
          this.writes.push(`enc ${l} ${i} ${dir} ${(hi << 8) | lo}`)
        }
        return out
      }
      case 0x05:
        // [0] ロックが外れているか、[1] 外している途中か、[2..] 外すキーの行列
        out[0] = this.locked ? 0 : 1
        out[1] = this.unlockInProgress ? 1 : 0
        out[2] = 0; out[3] = 0; out[4] = 0; out[5] = 1
        out.fill(0xff, 6)
        return out
      case 0x06:
        this.unlockInProgress = true; this.unlockCounter = 5 // 本物は、開いていても始めてしまう
        return out
      case 0x07: {
        if (this.unlockInProgress && this.unlockKeys.every((k) => this.pressed.has(k))) {
          this.unlockCounter--
          if (this.unlockCounter <= 0) { this.locked = false; this.unlockInProgress = false }
        } else if (this.unlockInProgress) {
          this.unlockCounter = 5
        }
        out[0] = this.locked ? 0 : 1
        out[1] = this.unlockInProgress ? 1 : 0
        out[2] = this.unlockCounter
        return out
      }
      case 0x09: {
        const cur = d[2] | (d[3] << 8)
        const list = [7, 0xffff].filter((q) => q > cur)
        out.fill(0xff)
        list.forEach((q, i) => { out[i * 2] = q & 0xff; out[i * 2 + 1] = q >> 8 })
        return out
      }
      case 0x0a:
        out[0] = 0
        if ((d[2] | (d[3] << 8)) === 7) { out[1] = 200; out[2] = 0 }
        return out
      case 0x0d:
        if (d[2] === 0x00) { out[0] = 4; out[1] = 0; out[2] = 0; out[3] = 0; out[31] = 0x0f; return out }
        if (d[2] === 0x01) { out[0] = 0; out[9] = 200; return out }
        out[0] = 1
        return out
      default:
        out[0] = 0xff
        return out
    }
  }
}

export const MOCK_ENCODERS = ENCODERS
