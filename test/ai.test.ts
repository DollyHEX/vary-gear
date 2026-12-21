import { Transport } from '../src/transport/transport'
import { MockKeyboard, MOCK_EXTRA } from '../src/transport/mock/mock-device'
import { readKeyboard } from '../src/core/device'
import { codecFor } from '../src/core/vil'
import { buildAiFileText, buildAiData, readAnswer, type AiContext } from '../src/core/ai-file'
import { buildAddresses } from '../src/core/address'
import { uidHex } from '../src/core/uid'

async function ctx(): Promise<AiContext> {
  const { state } = await readKeyboard(new Transport(new MockKeyboard()))
  return { state, codec: codecFor(state), layout: 'jis', extra: { ...MOCK_EXTRA, notes: { 'k:0:0:2': 'ペン', 'k:0:0:3': '消しゴム', 'k:2:3:0': 'あいさつ' }, apps: ['CLIP STUDIO PAINT'] } }
}
const letter = { head: 'HEAD', body: 'BODY', rules: 'RULES', answerTitle: 'ANSWER' }
const ans = (keys: unknown[], extra: Record<string, unknown> = {}) => '答えです！\n```json\n' + JSON.stringify({ format: 'vary-gear-answer', version: 1, keys, ...extra }) + '\n```\nどうぞ'

describe('AI に渡すファイル', () => {
  it('番地は見た目の行で A1…、ダイヤルは Dial1L/Dial1R', async () => {
    const c = await ctx()
    const a = buildAddresses(c.state.def)
    expect(a.lines[0]).toBe('A1 A2 A3 A4')
    expect(a.lines[1]).toBe('B1 B2 B3 B4 B5')
    expect(a.ofKey.get('0,0')).toBe('A1')
    expect(a.lines[a.lines.length - 1]).toBe('Dial1L Dial1R Dial2L Dial2R Dial3L Dial3R')
  })
  it('マクロの中身・背番号の数字そのものは入れない', async () => {
    const c = await ctx()
    const txt = buildAiFileText(c, letter)
    expect(txt.startsWith('HEAD')).toBe(true)
    expect(txt).not.toContain('vg-secret-macro')
    expect(txt).not.toContain(c.state.uid)
    const d = buildAiData(c)
    const macroKey = d.layers[2].keys.find((k) => String(k.now).startsWith('Macro'))
    expect(macroKey).toMatchObject({ lock: true, want: 'あいさつ' })
    expect(d.layers[0].keys.find((k) => k.at === 'A1')).toMatchObject({ now: 'Cmd+Z' })
    expect(d.layers[3].keys.find((k) => k.at === 'A1')).toMatchObject({ now: 'Ctrl+C' })
  })
})

describe('AI の答えの検問', () => {
  it('正しい答えは入る（文の中の JSON も見つける）', async () => {
    const c = await ctx()
    const r = readAnswer(ans([{ layer: 0, at: 'A3', send: 'P', sure: true }, { layer: 0, at: 'A4', send: 'Cmd+Shift+E', sure: false, note: 'たぶん' }], { suggestions: ['レイヤー1にも'], device_id: uidHex(c.state.uid) }), c)
    expect(r.problems).toEqual([])
    expect(r.changes.length).toBe(2)
    expect(r.unsure.length).toBe(1)
    expect(r.suggestions).toEqual(['レイヤー1にも'])
  })
  it('やりたいことが書いてないキーは止める', async () => {
    const c = await ctx()
    const r = readAnswer(ans([{ layer: 0, at: 'A1', send: 'Cmd+C' }]), c)
    expect(r.problems[0]).toMatchObject({ code: 'errNoWant' })
    expect(r.changes).toEqual([])
  })
  it('鍵（マクロのキー）は止める', async () => {
    const c = await ctx()
    const r = readAnswer(ans([{ layer: 2, at: 'D1', send: 'Cmd+C' }]), c)
    expect(r.problems[0]).toMatchObject({ code: 'errLock' })
  })
  it('マクロ・知らない名前・へんな文字・背番号ちがい', async () => {
    const c = await ctx()
    expect(readAnswer(ans([{ layer: 0, at: 'A3', send: 'Macro1' }]), c).problems[0]).toMatchObject({ code: 'errMacro' })
    expect(readAnswer(ans([{ layer: 0, at: 'A3', send: 'Cmd+Banana' }]), c).problems[0]).toMatchObject({ code: 'errSend' })
    expect(readAnswer(ans([{ layer: 0, at: 'A3', send: '<script>alert(1)</script>' }]), c).problems[0]).toMatchObject({ code: 'errSend' })
    expect(readAnswer(ans([{ layer: 0, at: 'A3', send: 'vial:QK_BOOT' }]), c).problems[0]).toMatchObject({ code: 'errUnsafe' })
    expect(readAnswer(ans([], { device_id: '0000000000000000' }), c).problems[0]).toMatchObject({ code: 'errUid' })
    expect(readAnswer('JSON なんてないよ', c).problems[0]).toMatchObject({ code: 'errNoJson' })
    expect(readAnswer('x'.repeat(300000), c).problems[0]).toMatchObject({ code: 'errTooBig' })
    expect(readAnswer(ans([{ layer: 9, at: 'A3', send: 'P' }]), c).problems[0]).toMatchObject({ code: 'errLayer' })
    expect(readAnswer(ans([{ layer: 0, at: 'Z9', send: 'P' }]), c).problems[0]).toMatchObject({ code: 'errAt' })
  })
  it('レイヤーキーや LT も読める', async () => {
    const c = await ctx()
    const r = readAnswer(ans([{ layer: 0, at: 'A3', send: 'TO(1)' }, { layer: 0, at: 'A4', send: 'LT(1, Space)' }]), c)
    expect(r.problems).toEqual([])
    expect(r.changes.map((x) => c.codec.serialize(x.after))).toEqual(['TO(1)', 'LT1(KC_SPACE)'])
  })
})

describe('ダイヤルの番地', () => {
  it('Dial1R も dial1r も読める', async () => {
    const c = await ctx()
    c.extra.notes = { 'e:0:0:1': '拡大' }
    const r = readAnswer(ans([{ layer: 0, at: 'dial1r', send: 'Cmd+=' }]), c)
    expect(r.problems).toEqual([])
    expect(r.changes[0].slot).toEqual({ kind: 'encoder', layer: 0, idx: 0, dir: 1 })
  })
})

describe('古い Vial（v5）の答え', () => {
  it('仮の番号を数字で書いても、安全とみなさない', async () => {
    const c = await ctx()
    const v5 = codecFor({ ...c.state, vialProtocol: 5 })
    const r = readAnswer(ans([{ layer: 0, at: 'A3', send: 'vial:0x999e' }]), { ...c, codec: v5 })
    expect(r.problems[0]).toMatchObject({ code: 'errUnsafe' })
  })
})
