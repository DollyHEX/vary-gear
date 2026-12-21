import { saveGate } from '../src/core/save-flag'

describe('「デバイスに保存」のスイッチ', () => {
  it('on なら、どのデバイスにも保存できる', () => {
    expect(saveGate({ flag: 'on', isMock: false })).toEqual({ ok: true })
  })
  it('off なら準備中（見学の子だけは書ける）', () => {
    expect(saveGate({ flag: 'off', isMock: false })).toEqual({ ok: false, reason: 'notReady' })
    expect(saveGate({ flag: 'off', isMock: true })).toEqual({ ok: true })
  })
})
