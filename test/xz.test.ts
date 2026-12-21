import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { xzDecompress, XzError } from '../src/core/xz'

const dir = new URL('./fixtures/xz/', import.meta.url)
const manifest = JSON.parse(readFileSync(new URL('manifest.json', dir), 'utf8')) as Record<string, { sha256: string; len: number }>

describe('XZ 解凍', () => {
  for (const [name, exp] of Object.entries(manifest)) {
    it(`${name} が Python の lzma と同じ中身になる`, () => {
      const out = xzDecompress(new Uint8Array(readFileSync(new URL(`${name}.xz`, dir))))
      expect(out.length).toBe(exp.len)
      expect(createHash('sha256').update(out).digest('hex')).toBe(exp.sha256)
    })
  }
  it('KB16 の定義が JSON にもどる', () => {
    const out = xzDecompress(new Uint8Array(readFileSync(new URL('kb16-def.xz', dir))))
    const json = JSON.parse(new TextDecoder().decode(out))
    expect(json.name).toBe('Dolly HEX KB16')
  })
  it('こわれたデータは止まる（白い画面にしない）', () => {
    const good = new Uint8Array(readFileSync(new URL('kb16-def.xz', dir)))
    for (const i of [0, 8, 20, 60, good.length - 30, good.length - 5]) {
      const bad = good.slice()
      bad[i] ^= 0x55
      expect(() => xzDecompress(bad)).toThrow()
    }
    expect(() => xzDecompress(good.slice(0, good.length - 40))).toThrow(XzError)
    expect(() => xzDecompress(new Uint8Array(10))).toThrow(XzError)
  })
  it('大きすぎる中身は止まる', () => {
    const big = new Uint8Array(readFileSync(new URL('big-default.xz', dir)))
    expect(() => xzDecompress(big, 1000)).toThrow(XzError)
  })
})
