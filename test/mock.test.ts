import { Transport } from '../src/transport/transport'
import { MockKeyboard, MOCK_UID } from '../src/transport/mock/mock-device'
import { readKeyboard, NotVialError } from '../src/core/device'
import { exportVil, parseVil, stateFromVil } from '../src/core/vil'
import { CommandNotAllowedError } from '../src/transport/commands'

describe('見学用の子', () => {
  it('本物と同じ流れで読める', async () => {
    const t = new Transport(new MockKeyboard())
    const { state } = await readKeyboard(t)
    expect(state.def.name).toBe('DollyHEX Pad')
    expect(state.uid).toBe(MOCK_UID)
    expect(state.layers).toBe(4)
    expect(state.def.keys.length).toBe(19)
    expect(state.def.encoderCount).toBe(3)
    const vil = exportVil(state)
    expect(vil).toContain('"uid": 15766335715238466055')
    expect(vil).toContain('"LGUI(KC_Z)"')
    // 書いて読んで書いても同じ
    expect(exportVil(stateFromVil(state.def, parseVil(vil)))).toBe(vil)
  })
  it('Vial でない子を見分ける', async () => {
    const t = new Transport(new MockKeyboard({ notVial: true }))
    await expect(readKeyboard(t)).rejects.toBeInstanceOf(NotVialError)
  })
  it('書く命令は withWrite の中だけ', async () => {
    const m = new MockKeyboard()
    const t = new Transport(m)
    expect(() => t.request([0x05, 0, 0, 0, 0, 4])).toThrow(CommandNotAllowedError)
    await t.withWrite(() => t.request([0x05, 0, 0, 0, 0, 4]))
    expect(m.writes).toEqual(['key 0 0 0 4'])
  })
  it('リセット・ブートローダー・マクロ書きこみは、withWrite でも通さない', async () => {
    const t = new Transport(new MockKeyboard())
    await t.withWrite(async () => {
      for (const cmd of [[0x0b], [0x0f], [0x06], [0xfe, 0x0b], [0xfe, 0x0c], [0xfe, 0x08], [0x09], [0x07], [0x13], [0x10], [0xfe, 0x0d, 0x02], [0xfe, 0x0d, 0x04], [0xfe, 0x06]]) {
        expect(() => t.request(cmd)).toThrow(CommandNotAllowedError)
      }
    })
  })
  it('鍵をあける命令は withUnlock の中だけ', async () => {
    const t = new Transport(new MockKeyboard())
    expect(() => t.request([0xfe, 0x06])).toThrow(CommandNotAllowedError)
    await t.withUnlock(() => t.request([0xfe, 0x07]))
    await t.withUnlock(async () => {
      expect(() => t.request([0x05, 0, 0, 0, 0, 4])).toThrow(CommandNotAllowedError)
    })
  })
  it('時間切れでとまる', async () => {
    const t = new Transport(new MockKeyboard({ silent: true }), 50, 0)
    await expect(t.request([0x01])).rejects.toThrow()
  })
})
