// SPDX-License-Identifier: GPL-2.0-or-later
// XZ（LZMA2）を解凍する小さな係。Vial の定義ファイル（vial.json を XZ でちぢめたもの）を読むためだけに使う。
// 外の部品・WebAssembly を使わないので、CSP（script-src 'self'）のままで動く。
// 作りは xz 形式の仕様（tukaani.org の「The .xz File Format」）と LZMA の一般的な解きかたにそっている。

/** 解凍してよい大きさの上限（定義ファイルは数十KB。大きすぎるものは読む前に止める） */
export const XZ_MAX_OUTPUT = 4 * 1024 * 1024

export class XzError extends Error {}

const HEADER_MAGIC = [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00]

// ---- チェックサム ----
let CRC32_TABLE: Uint32Array | null = null
export function crc32(data: Uint8Array, start = 0, end = data.length): number {
  if (!CRC32_TABLE) {
    CRC32_TABLE = new Uint32Array(256)
    for (let i = 0; i < 256; i++) {
      let c = i
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      CRC32_TABLE[i] = c >>> 0
    }
  }
  let crc = 0xffffffff
  for (let i = start; i < end; i++) crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

let CRC64_TABLE: BigUint64Array | null = null
export function crc64(data: Uint8Array): bigint {
  const poly = 0xc96c5795d7870f42n
  if (!CRC64_TABLE) {
    CRC64_TABLE = new BigUint64Array(256)
    for (let i = 0; i < 256; i++) {
      let c = BigInt(i)
      for (let k = 0; k < 8; k++) c = c & 1n ? poly ^ (c >> 1n) : c >> 1n
      CRC64_TABLE[i] = c
    }
  }
  let crc = 0xffffffffffffffffn
  for (let i = 0; i < data.length; i++) crc = CRC64_TABLE[Number((crc ^ BigInt(data[i])) & 0xffn)] ^ (crc >> 8n)
  return crc ^ 0xffffffffffffffffn
}

// ---- LZMA ----
const N_STATES = 12
const POS_STATES_MAX = 16
const MATCH_MIN_LEN = 2
const END_POS_MODEL_INDEX = 14
const FULL_DISTANCES = 128
const ALIGN_BITS = 4

class RangeDecoder {
  range = 0
  code = 0
  pos: number
  end: number
  constructor(private buf: Uint8Array, start: number, end: number) {
    this.pos = start
    this.end = end
    if (this.byte() !== 0) throw new XzError('range coder の最初のバイトが 0 ではありません')
    this.range = 0xffffffff
    this.code = 0
    for (let i = 0; i < 4; i++) this.code = ((this.code << 8) | this.byte()) >>> 0
  }
  private byte(): number {
    if (this.pos >= this.end) throw new XzError('データが途中で終わっています')
    return this.buf[this.pos++]
  }
  private normalize() {
    if (this.range < 0x1000000) {
      this.range = (this.range << 8) >>> 0
      this.code = ((this.code << 8) | this.byte()) >>> 0
    }
  }
  bit(probs: Uint16Array, i: number): number {
    const p = probs[i]
    const bound = ((this.range >>> 11) * p) >>> 0
    let b: number
    if (this.code < bound) {
      this.range = bound
      probs[i] = p + ((2048 - p) >>> 5)
      b = 0
    } else {
      this.range = (this.range - bound) >>> 0
      this.code = (this.code - bound) >>> 0
      probs[i] = p - (p >>> 5)
      b = 1
    }
    this.normalize()
    return b
  }
  direct(n: number): number {
    let r = 0
    for (let i = 0; i < n; i++) {
      this.range = this.range >>> 1
      let b = 0
      if (this.code >= this.range) {
        this.code = (this.code - this.range) >>> 0
        b = 1
      }
      r = ((r << 1) | b) >>> 0
      this.normalize()
    }
    return r
  }
  tree(probs: Uint16Array, base: number, bits: number): number {
    let m = 1
    for (let i = 0; i < bits; i++) m = (m << 1) | this.bit(probs, base + m)
    return m - (1 << bits)
  }
  reverseTree(probs: Uint16Array, base: number, bits: number): number {
    let m = 1
    let sym = 0
    for (let i = 0; i < bits; i++) {
      const b = this.bit(probs, base + m)
      m = (m << 1) | b
      sym |= b << i
    }
    return sym
  }
}

class LenDecoder {
  choice = new Uint16Array(2)
  low = new Uint16Array(POS_STATES_MAX << 3)
  mid = new Uint16Array(POS_STATES_MAX << 3)
  high = new Uint16Array(256)
  reset() {
    this.choice.fill(1024)
    this.low.fill(1024)
    this.mid.fill(1024)
    this.high.fill(1024)
  }
  decode(rc: RangeDecoder, posState: number): number {
    if (rc.bit(this.choice, 0) === 0) return rc.tree(this.low, posState << 3, 3)
    if (rc.bit(this.choice, 1) === 0) return 8 + rc.tree(this.mid, posState << 3, 3)
    return 16 + rc.tree(this.high, 0, 8)
  }
}

class Lzma {
  lc = 0
  lp = 0
  pb = 0
  state = 0
  reps = [0, 0, 0, 0]
  isMatch = new Uint16Array(N_STATES << 4)
  isRep = new Uint16Array(N_STATES)
  isRepG0 = new Uint16Array(N_STATES)
  isRepG1 = new Uint16Array(N_STATES)
  isRepG2 = new Uint16Array(N_STATES)
  isRep0Long = new Uint16Array(N_STATES << 4)
  posSlot = new Uint16Array(4 << 6)
  specPos = new Uint16Array(1 + FULL_DISTANCES - END_POS_MODEL_INDEX)
  align = new Uint16Array(1 << ALIGN_BITS)
  lenDec = new LenDecoder()
  repLenDec = new LenDecoder()
  literal = new Uint16Array(0x300 << 4)
  /** 前のかたまりからつづいている「くりかえし」の残り */
  pendingLen = 0

  setProps(props: number) {
    if (props > 224) throw new XzError('LZMA の設定値がおかしいです')
    this.lc = props % 9
    props = Math.floor(props / 9)
    this.lp = props % 5
    this.pb = Math.floor(props / 5)
    if (this.lc + this.lp > 4) throw new XzError('LZMA2 の lc+lp が大きすぎます')
    if (this.pb > 4) throw new XzError('LZMA の pb が大きすぎます')
  }

  resetState() {
    this.state = 0
    this.reps = [0, 0, 0, 0]
    this.pendingLen = 0
    for (const a of [this.isMatch, this.isRep, this.isRepG0, this.isRepG1, this.isRepG2, this.isRep0Long,
      this.posSlot, this.specPos, this.align, this.literal]) a.fill(1024)
    this.lenDec.reset()
    this.repLenDec.reset()
  }

  /** out[outPos..outPos+size) を作る。dictStart はいまの辞書のはじまり（それより前は参照できない） */
  decodeChunk(rc: RangeDecoder, out: Uint8Array, outPos: number, size: number, dictStart: number): void {
    const end = outPos + size
    let pos = outPos
    const pbMask = (1 << this.pb) - 1
    const lpMask = (1 << this.lp) - 1
    const lc = this.lc
    const copy = (dist: number, len: number) => {
      if (pos - dist - 1 < dictStart) throw new XzError('くりかえしの位置が辞書の外です')
      while (len > 0 && pos < end) {
        out[pos] = out[pos - dist - 1]
        pos++
        len--
      }
      this.pendingLen = len
    }
    if (this.pendingLen > 0) copy(this.reps[0], this.pendingLen)
    while (pos < end) {
      const posState = pos & pbMask
      if (rc.bit(this.isMatch, (this.state << 4) + posState) === 0) {
        const prev = pos > dictStart ? out[pos - 1] : 0
        const base = 0x300 * (((pos & lpMask) << lc) + (prev >> (8 - lc)))
        let sym = 1
        if (this.state >= 7) {
          if (pos - this.reps[0] - 1 < dictStart) throw new XzError('くりかえしの位置が辞書の外です')
          let matchByte = out[pos - this.reps[0] - 1]
          while (sym < 0x100) {
            const matchBit = (matchByte >> 7) & 1
            matchByte <<= 1
            const b = rc.bit(this.literal, base + ((1 + matchBit) << 8) + sym)
            sym = (sym << 1) | b
            if (matchBit !== b) break
          }
        }
        while (sym < 0x100) sym = (sym << 1) | rc.bit(this.literal, base + sym)
        out[pos++] = sym & 0xff
        this.state = this.state < 4 ? 0 : this.state < 10 ? this.state - 3 : this.state - 6
        continue
      }
      let len: number
      if (rc.bit(this.isRep, this.state) === 0) {
        this.reps[3] = this.reps[2]
        this.reps[2] = this.reps[1]
        this.reps[1] = this.reps[0]
        len = this.lenDec.decode(rc, posState)
        this.state = this.state < 7 ? 7 : 10
        this.reps[0] = this.decodeDistance(rc, len)
        if (this.reps[0] === 0xffffffff) throw new XzError('LZMA2 の中に終わりの印があります')
      } else {
        if (rc.bit(this.isRepG0, this.state) === 0) {
          if (rc.bit(this.isRep0Long, (this.state << 4) + posState) === 0) {
            this.state = this.state < 7 ? 9 : 11
            copy(this.reps[0], 1)
            continue
          }
        } else {
          let dist: number
          if (rc.bit(this.isRepG1, this.state) === 0) {
            dist = this.reps[1]
          } else {
            if (rc.bit(this.isRepG2, this.state) === 0) {
              dist = this.reps[2]
            } else {
              dist = this.reps[3]
              this.reps[3] = this.reps[2]
            }
            this.reps[2] = this.reps[1]
          }
          this.reps[1] = this.reps[0]
          this.reps[0] = dist
        }
        len = this.repLenDec.decode(rc, posState)
        this.state = this.state < 7 ? 8 : 11
      }
      copy(this.reps[0], len + MATCH_MIN_LEN)
    }
  }

  private decodeDistance(rc: RangeDecoder, len: number): number {
    const lenState = Math.min(len, 3)
    const slot = rc.tree(this.posSlot, lenState << 6, 6)
    if (slot < 4) return slot
    const directBits = (slot >>> 1) - 1
    let dist = ((2 | (slot & 1)) << directBits) >>> 0
    if (slot < END_POS_MODEL_INDEX) {
      dist = (dist + rc.reverseTree(this.specPos, dist - slot - 1, directBits)) >>> 0
    } else {
      dist = (dist + ((rc.direct(directBits - ALIGN_BITS) << ALIGN_BITS) >>> 0)) >>> 0
      dist = (dist + rc.reverseTree(this.align, 0, ALIGN_BITS)) >>> 0
    }
    return dist
  }
}

function readVarint(buf: Uint8Array, p: { i: number }, limit: number): number {
  let v = 0
  let mul = 1
  for (let n = 0; n < 9; n++) {
    if (p.i >= limit) throw new XzError('ヘッダーが途中で終わっています')
    const b = buf[p.i++]
    v += (b & 0x7f) * mul
    if ((b & 0x80) === 0) return v
    mul *= 128
  }
  throw new XzError('数字が長すぎます')
}

/** .xz のデータを解凍する */
export function xzDecompress(input: Uint8Array, maxOutput = XZ_MAX_OUTPUT): Uint8Array {
  if (input.length < 32) throw new XzError('XZ のデータが短すぎます')
  for (let i = 0; i < 6; i++) if (input[i] !== HEADER_MAGIC[i]) throw new XzError('XZ のデータではありません')
  if (input[6] !== 0 || (input[7] & 0xf0) !== 0) throw new XzError('XZ のヘッダーがおかしいです')
  const checkType = input[7] & 0x0f
  const storedCrc = (input[8] | (input[9] << 8) | (input[10] << 16) | (input[11] << 24)) >>> 0
  if (crc32(input, 6, 8) !== storedCrc) throw new XzError('XZ のヘッダーのチェックが合いません')
  const checkSize = checkType === 0 ? 0 : checkType === 1 ? 4 : checkType === 4 ? 8 : checkType === 10 ? 32 : -1
  if (checkSize < 0) throw new XzError('知らないチェックの種類です')

  const chunks: Uint8Array[] = []
  let total = 0
  let p = 12
  while (true) {
    if (p >= input.length) throw new XzError('XZ のデータが途中で終わっています')
    const hsByte = input[p]
    if (hsByte === 0) break // ここからインデックス
    const headerSize = (hsByte + 1) * 4
    const hEnd = p + headerSize
    if (hEnd > input.length) throw new XzError('ブロックのヘッダーが途中で終わっています')
    const hCrc = (input[hEnd - 4] | (input[hEnd - 3] << 8) | (input[hEnd - 2] << 16) | (input[hEnd - 1] << 24)) >>> 0
    if (crc32(input, p, hEnd - 4) !== hCrc) throw new XzError('ブロックのヘッダーのチェックが合いません')
    const flags = input[p + 1]
    const nFilters = (flags & 0x03) + 1
    const cur = { i: p + 2 }
    if (flags & 0x40) readVarint(input, cur, hEnd - 4)
    if (flags & 0x80) readVarint(input, cur, hEnd - 4)
    let dictProps = -1
    for (let f = 0; f < nFilters; f++) {
      const id = readVarint(input, cur, hEnd - 4)
      const propSize = readVarint(input, cur, hEnd - 4)
      if (id !== 0x21 || nFilters !== 1 || propSize !== 1) throw new XzError('LZMA2 以外のフィルターは読めません')
      dictProps = input[cur.i]
      cur.i += propSize
    }
    if (dictProps > 40) throw new XzError('辞書の大きさがおかしいです')

    // LZMA2 のかたまり
    const block = decodeLzma2(input, hEnd, maxOutput - total)
    chunks.push(block.out)
    total += block.out.length
    p = block.next
    while ((p - hEnd) % 4 !== 0) {
      if (input[p] !== 0) throw new XzError('ブロックのすきまがおかしいです')
      p++
    }
    if (p + checkSize > input.length) throw new XzError('チェックが途中で終わっています')
    if (checkType === 1) {
      const c = (input[p] | (input[p + 1] << 8) | (input[p + 2] << 16) | (input[p + 3] << 24)) >>> 0
      if (crc32(block.out) !== c) throw new XzError('中身のチェック（CRC32）が合いません')
    } else if (checkType === 4) {
      let c = 0n
      for (let i = 7; i >= 0; i--) c = (c << 8n) | BigInt(input[p + i])
      if (crc64(block.out) !== c) throw new XzError('中身のチェック（CRC64）が合いません')
    } else if (checkType === 10) {
      throw new XzError('SHA-256 のチェックはまだ読めません')
    }
    p += checkSize
  }
  // インデックス（目次）とおしまいの札を確かめる
  const indexStart = p
  const ip = { i: p + 1 }
  const records = readVarint(input, ip, input.length)
  if (records !== chunks.length) throw new XzError('目次のブロック数が合いません')
  for (let r = 0; r < records; r++) {
    readVarint(input, ip, input.length)
    const usize = readVarint(input, ip, input.length)
    if (usize !== chunks[r].length) throw new XzError('目次の大きさが合いません')
  }
  while ((ip.i - indexStart) % 4 !== 0) {
    if (input[ip.i] !== 0) throw new XzError('目次のすきまがおかしいです')
    ip.i++
  }
  if (ip.i + 4 + 12 > input.length) throw new XzError('目次が途中で終わっています')
  const iCrc = (input[ip.i] | (input[ip.i + 1] << 8) | (input[ip.i + 2] << 16) | (input[ip.i + 3] << 24)) >>> 0
  if (crc32(input, indexStart, ip.i) !== iCrc) throw new XzError('目次のチェックが合いません')
  const f = ip.i + 4
  const fCrc = (input[f] | (input[f + 1] << 8) | (input[f + 2] << 16) | (input[f + 3] << 24)) >>> 0
  if (crc32(input, f + 4, f + 10) !== fCrc) throw new XzError('おしまいの札のチェックが合いません')
  if (input[f + 8] !== input[6] || input[f + 9] !== input[7]) throw new XzError('おしまいの札の設定が合いません')
  if (input[f + 10] !== 0x59 || input[f + 11] !== 0x5a) throw new XzError('おしまいの札がありません')
  const out = new Uint8Array(total)
  let o = 0
  for (const c of chunks) {
    out.set(c, o)
    o += c.length
  }
  return out
}

function decodeLzma2(buf: Uint8Array, start: number, maxOut: number): { out: Uint8Array; next: number } {
  let cap = 64 * 1024
  let out = new Uint8Array(cap)
  let outPos = 0
  let dictStart = 0
  let p = start
  const lz = new Lzma()
  let needProps = true
  let needDictReset = true
  const ensure = (n: number) => {
    if (outPos + n > maxOut) throw new XzError('解凍すると大きすぎます')
    if (outPos + n <= cap) return
    while (outPos + n > cap) cap *= 2
    const nb = new Uint8Array(cap)
    nb.set(out.subarray(0, outPos))
    out = nb
  }
  while (true) {
    if (p >= buf.length) throw new XzError('LZMA2 のデータが途中で終わっています')
    const ctrl = buf[p++]
    if (ctrl === 0x00) break
    if (ctrl === 0x01 || ctrl === 0x02) {
      if (p + 2 > buf.length) throw new XzError('LZMA2 のデータが途中で終わっています')
      const size = ((buf[p] << 8) | buf[p + 1]) + 1
      p += 2
      if (ctrl === 0x01) {
        dictStart = outPos
        needDictReset = false
      } else if (needDictReset) throw new XzError('LZMA2 の辞書がはじまっていません')
      if (p + size > buf.length) throw new XzError('LZMA2 のデータが途中で終わっています')
      ensure(size)
      out.set(buf.subarray(p, p + size), outPos)
      outPos += size
      p += size
      continue
    }
    if (ctrl < 0x80) throw new XzError('LZMA2 の印がおかしいです')
    if (p + 4 > buf.length) throw new XzError('LZMA2 のデータが途中で終わっています')
    const unpacked = ((ctrl & 0x1f) << 16) + (buf[p] << 8) + buf[p + 1] + 1
    const packed = (buf[p + 2] << 8) + buf[p + 3] + 1
    p += 4
    const reset = (ctrl >> 5) & 3
    if (reset === 3) {
      dictStart = outPos
      needDictReset = false
    } else if (needDictReset) throw new XzError('LZMA2 の辞書がはじまっていません')
    if (reset >= 2) {
      if (p >= buf.length) throw new XzError('LZMA2 のデータが途中で終わっています')
      lz.setProps(buf[p++])
      needProps = false
    } else if (needProps) throw new XzError('LZMA2 の設定がまだありません')
    if (reset >= 1) lz.resetState()
    if (p + packed > buf.length) throw new XzError('LZMA2 のデータが途中で終わっています')
    ensure(unpacked)
    const rc = new RangeDecoder(buf, p, p + packed)
    lz.decodeChunk(rc, out, outPos, unpacked, dictStart)
    outPos += unpacked
    p += packed
  }
  return { out: out.slice(0, outPos), next: p }
}
