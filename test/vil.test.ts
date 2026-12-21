import { readFileSync } from 'node:fs'
import { buildDef } from '../src/core/vial-def'
import { exportVil, parseVil, stateFromVil, applyVilKeys } from '../src/core/vil'
import { parseJsonKeepingUid, pyDumps, RawNumber } from '../src/core/pyjson'

const vilText = readFileSync(new URL('./fixtures/kb16-yellow-default.vil', import.meta.url), 'utf8')
const def = buildDef(JSON.parse(readFileSync(new URL('./fixtures/kb16-vial.json', import.meta.url), 'utf8')))

describe('pyjson', () => {
  it('Python と同じ区切り・ASCII のがし', () => {
    expect(pyDumps({ a: [1, 'x'], b: 'あ"\n', c: null, d: true })).toBe('{"a": [1, "x"], "b": "\\u3042\\"\\n", "c": null, "d": true}')
  })
  it('uid を化けさせない', () => {
    for (const u of ['15766335715238466055', '3016139115617082192']) {
      const o = parseJsonKeepingUid(`{"version": 1, "uid": ${u}, "x": "\\"uid\\": 5"}`, 1000) as Record<string, unknown>
      expect(o.uid).toBe(u)
      expect(o.x).toBe('"uid": 5')
      expect(pyDumps({ uid: new RawNumber(u) })).toBe(`{"uid": ${u}}`)
    }
  })
  it('大きすぎるものは読む前に止める', () => {
    expect(() => parseJsonKeepingUid('[' + '1,'.repeat(100) + '1]', 50)).toThrow()
  })
})

describe('定義', () => {
  it('KB16 の地図：キー19個・ダイヤル5つ', () => {
    expect(def.rows).toBe(4)
    expect(def.cols).toBe(5)
    expect(def.keys.length).toBe(19)
    expect(def.encoderCount).toBe(5)
    expect(def.encoders.length).toBe(10)
    expect(def.rowcol.has('3,4')).toBe(false)
  })
})

describe('.vil', () => {
  it('読んで書くと、Vial 本家と1文字ちがわない', () => {
    const st = stateFromVil(def, parseVil(vilText))
    expect(st.uid).toBe('3016139115617082192')
    expect(st.layers).toBe(20)
    expect(exportVil(st)).toBe(vilText)
  })
  it('vary_gear 欄は最後に足されるだけ', () => {
    const st = stateFromVil(def, parseVil(vilText))
    const out = exportVil(st, { layer_names: ['クリスタ'] })
    expect(out.startsWith(vilText.slice(0, -1))).toBe(true)
    expect(out.endsWith(', "vary_gear": {"layer_names": ["\\u30af\\u30ea\\u30b9\\u30bf"]}}')).toBe(true)
    const back = parseVil(out)
    expect(back.extra.layer_names).toEqual(['クリスタ'])
  })
  it('新しい名前（KC_LBRC など）でも読める', () => {
    const st = stateFromVil(def, parseVil(vilText))
    const t = vilText.replace('"KC_LBRACKET"', '"KC_LBRC"')
    const { state, problems } = applyVilKeys(st, parseVil(t))
    expect(problems).toEqual([])
    expect(exportVil(state)).toBe(vilText)
  })
  it('知らない名前は止めて理由を返す', () => {
    const st = stateFromVil(def, parseVil(vilText))
    const t = vilText.replace('"KC_DELETE"', '"KC_NANIKORE"')
    const { problems } = applyVilKeys(st, parseVil(t))
    expect(problems[0]).toMatchObject({ code: 'unknown-name', value: 'KC_NANIKORE' })
  })
  it('背番号ちがいは知らせる', () => {
    const st = stateFromVil(def, parseVil(vilText))
    const t = vilText.replace('3016139115617082192', '15766335715238466055')
    const { problems } = applyVilKeys(st, parseVil(t))
    expect(problems.some((p) => p.code === 'uid-mismatch')).toBe(true)
  })
})
