// @vitest-environment jsdom
// デバイスに書く道の安全：書く前にぜんぶ確かめる・本当の値を信じる・順番に書く・古い Vial の仮の番号
import { describe, it, expect, beforeEach } from 'vitest'
import { Transport } from '../src/transport/transport'
import { MockKeyboard } from '../src/transport/mock/mock-device'
import { readKeyboard } from '../src/core/device'
import { checkChanges, writeChanges } from '../src/core/write'
import { getSlot, type KeySlot } from '../src/core/keymap'
import { KeycodeCodec } from '../src/core/keycodes/codec'
import { isSafeMeaning, meaningOf } from '../src/core/keycodes/friendly'
import { findAnswerJson } from '../src/core/ai-file'
import { MemoryKV, setStorage } from '../src/core/storage'
import { session } from '../src/ui/session'

const KC_B = 0x05
const KC_C = 0x06
const A: KeySlot = { kind: 'key', layer: 1, row: 1, col: 0 }
const B: KeySlot = { kind: 'key', layer: 1, row: 1, col: 1 }
const mock = () => (session as unknown as { mock: MockKeyboard }).mock

beforeEach(() => setStorage(new MemoryKV()))

describe('古い Vial（v5）の仮の番号', () => {
  const ctx = (p: number) => ({ vialProtocol: p, layers: 4, macroCount: 4, tapDanceCount: 0, customKeycodeCount: null })
  it('v5 では えらべない・読みこまない・安全とみなさない', () => {
    const c = new KeycodeCodec(ctx(5))
    for (const n of ['QK_LAYER_LOCK', 'QK_REPEAT_KEY', 'QK_CAPS_WORD_TOGGLE', 'RM_TOGG']) expect(c.value(n), n).toBeUndefined()
    expect(c.deserialize('PDF(1)')).toBeNull()
    expect(c.deserialize('QK_REPEAT_KEY')).toBeNull()
    expect(isSafeMeaning(meaningOf(0x999f, c))).toBe(false)
    expect(c.value('KC_A')).toBe(4)
  })
  it('.vil から読むときは、本家と同じ番号で受けとる（書き出し→読みこみが同じ）', () => {
    const c = new KeycodeCodec(ctx(5))
    expect(c.serialize(0x9990)).toBe('RM_ON')
    expect(c.deserialize('RM_ON', true)).toBe(0x9990)
    expect(c.deserialize('RM_ON')).toBeNull()
    expect(c.deserialize('PDF(1)', true)).toBeNull() // 16bit に入らないものは読まない
  })
  it('v6 ではふつうに使える', () => {
    const c = new KeycodeCodec(ctx(6))
    expect(c.value('QK_LAYER_LOCK')).toBeDefined()
    expect(isSafeMeaning(meaningOf(c.value('QK_LAYER_LOCK')!, c))).toBe(true)
  })
})

describe('書く前にぜんぶ確かめる', () => {
  it('1つでもおかしければ、なにも送らない', async () => {
    const m = new MockKeyboard()
    const t = new Transport(m)
    const { state } = await readKeyboard(t)
    const ok = { slot: A, before: getSlot(state, A), after: KC_B }
    await expect(writeChanges(t, state, [ok, { slot: B, before: 0, after: 0x10000 }])).rejects.toThrow('bad-keycode')
    await expect(writeChanges(t, state, [ok, { slot: { kind: 'key', layer: -1, row: 0, col: 0 }, before: 0, after: 1 }])).rejects.toThrow('bad-slot')
    await expect(writeChanges(t, state, [ok, { slot: { kind: 'encoder', layer: 0, idx: 0, dir: 2 }, before: 0, after: 1 }])).rejects.toThrow('bad-slot')
    expect(m.writes).toEqual([])
    expect(() => checkChanges(state, [ok])).not.toThrow()
  })
})

describe('保存は本当の値を信じる', () => {
  it('入らなかったキーは、入ったことにしない', async () => {
    await session.startDemo({ storeZeroFor: KC_B })
    const before = getSlot(session.get().device!, A)
    await session.saveToDevice([{ slot: A, before, after: KC_B }])
    expect(getSlot(session.get().device!, A)).toBe(0)
    expect(session.get().toasts.some((x) => x.key === 'save.verifyFailed')).toBe(true)
  })

  it('とちゅうで送れなくなったら、送った分だけを入ったことにする', async () => {
    await session.startDemo({ failAfterKeyWrites: 1 })
    const d = session.get().device!
    const ok = await session.saveToDevice([{ slot: A, before: getSlot(d, A), after: KC_B }, { slot: B, before: getSlot(d, B), after: KC_C }])
    expect(ok).toBe('some')
    expect(mock().writes.length).toBe(1)
    expect(getSlot(session.get().device!, A)).toBe(KC_B)
    expect(getSlot(session.get().device!, B)).toBe(getSlot(d, B))
    // 一部だけ入ったときは「元に戻す」を出さない（なにが入ったかは画面の差分で見える）
    expect(session.get().lastWrite).toBeNull()
    expect(session.get().toasts.some((x) => x.undo)).toBe(false)
  })

  it('2つ同時に保存しても、順番に書いて両方のこる', async () => {
    await session.startDemo()
    const d = session.get().device!
    await Promise.all([
      session.saveToDevice([{ slot: A, before: getSlot(d, A), after: KC_B }]),
      session.saveToDevice([{ slot: B, before: getSlot(d, B), after: KC_C }]),
    ])
    expect(getSlot(session.get().device!, A)).toBe(KC_B)
    expect(getSlot(session.get().device!, B)).toBe(KC_C)
  })

  it('確かめられなかった保存では、前の「元に戻す」ボタンが消える', async () => {
    await session.startDemo({ storeZeroFor: KC_C })
    const d = session.get().device!
    await session.saveToDevice([{ slot: A, before: getSlot(d, A), after: KC_B }])
    expect(session.get().toasts.some((x) => x.undo)).toBe(true)
    await session.saveToDevice([{ slot: B, before: getSlot(d, B), after: KC_C }])
    expect(session.get().toasts.some((x) => x.undo)).toBe(false)
    expect(session.get().lastWrite).toBeNull()
  })

  it('元に戻すと、デバイスは戻り、あとから変えた下書きはそのまま', async () => {
    await session.startDemo()
    const orig = getSlot(session.get().device!, A)
    await session.saveToDevice([{ slot: A, before: orig, after: KC_B }])
    await session.setKey(A, KC_C) // 見学モードなので下書きだけ
    await session.undoLast()
    expect(getSlot(session.get().device!, A)).toBe(orig)
    expect(getSlot(session.get().work!, A)).toBe(KC_C)
  })
})

describe('AI の答えさがし', () => {
  it('かっこだらけの文でも、すぐ終わる', () => {
    const t0 = performance.now()
    expect(findAnswerJson('{'.repeat(256 * 1024))).toBeNull()
    expect(findAnswerJson('"' + '{'.repeat(256 * 1024))).toBeNull()
    expect(performance.now() - t0).toBeLessThan(3000)
  })
  it('はぐれた " があっても、次の行の答えは見つかる', () => {
    const o = findAnswerJson('メモ "とちゅう\n{"format":"vary-gear-answer","version":1,"keys":[]}\nおわり')
    expect(o).toMatchObject({ format: 'vary-gear-answer' })
  })
})
