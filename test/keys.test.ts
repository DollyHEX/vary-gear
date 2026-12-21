import { KeycodeCodec } from '../src/core/keycodes/codec'
import { comboText, meaningOfName, isSafeMeaning, keySymbol } from '../src/core/keycodes/friendly'
import { parseShortcut, comboToCode, searchShortcuts, convertForOs, shortcutFor, codeToCombo } from '../src/core/keycodes/shortcut'

const codec = new KeycodeCodec({ vialProtocol: 6, layers: 4, macroCount: 4, tapDanceCount: 4, customKeycodeCount: null })
const code = (s: string) => comboToCode(parseShortcut(s)!, codec)

describe('ショートカットの書きかたを読む', () => {
  it('いろいろな書きかたが同じになる', () => {
    const z = codec.deserialize('LGUI(KC_Z)')
    expect(code('⌘Z')).toBe(z)
    expect(code('Cmd+Z')).toBe(z)
    expect(code('command + z')).toBe(z)
    expect(code('ＣＭＤ＋Ｚ')).toBe(z)
    const sz = codec.deserialize('LSFT(LGUI(KC_Z))')
    expect(code('⇧⌘Z')).toBe(sz)
    expect(code('Cmd+Shift+Z')).toBe(sz)
    expect(code('Shift+Cmd+Z')).toBe(sz)
    expect(code('Ctrl+Z')).toBe(codec.deserialize('LCTL(KC_Z)'))
    expect(code('Option+A')).toBe(codec.deserialize('LALT(KC_A)'))
    expect(code('Alt+F4')).toBe(codec.deserialize('LALT(KC_F4)'))
  })
  it('テンキーの1とふつうの1は別', () => {
    expect(code('Num1')).toBe(codec.value('KC_KP_1'))
    expect(code('1')).toBe(codec.value('KC_1'))
    expect(code('Num1')).not.toBe(code('1'))
  })
  it('記号は打ちたい文字で書ける（配列で変わる）', () => {
    expect(parseShortcut('@', 'us')).toEqual({ mods: 2, name: 'KC_2' })
    expect(parseShortcut('@', 'jis')).toEqual({ mods: 0, name: 'KC_LBRACKET' })
    expect(parseShortcut('Cmd++')?.name).toBe('KC_EQUAL')
  })
  it('読めないものは null', () => {
    expect(parseShortcut('Cmd+Banana')).toBeNull()
    expect(parseShortcut('')).toBeNull()
    expect(parseShortcut('<script>')).toBeNull()
  })
})

describe('検索窓', () => {
  for (const q of ['⌘Z', 'Ctrl+Z', '取り消し', '戻る', 'undo', '復原']) {
    it(`「${q}」で取り消しが出る`, () => {
      const r = searchShortcuts(q, 'jis')
      expect(r.some((x) => x.kind === 'shortcut' && x.entry.id === 'undo')).toBe(true)
    })
  }
  it('⇧⌘Z はやり直し', () => {
    const r = searchShortcuts('⇧⌘Z', 'us')
    expect(r[0]).toMatchObject({ kind: 'shortcut', entry: { id: 'redo' } })
  })
})

describe('ことばの見せかた', () => {
  it('⌘Z は「取り消し」、⇧⌘Z は「やり直し」', () => {
    expect(shortcutFor(codeToCombo(code('⌘Z')!, codec)!, 'mac')?.id).toBe('undo')
    expect(shortcutFor(codeToCombo(code('⇧⌘Z')!, codec)!, 'mac')?.id).toBe('redo')
  })
  it('暗号（LGui・LSA）を見せない', () => {
    const m = meaningOfName(codec.serialize(code('⇧⌘Z')!))
    expect(m).toEqual({ kind: 'basic', name: 'KC_Z', mods: 0x0a })
    expect(comboText(0x0a, 'KC_Z', 'mac', 'us')).toBe('⇧⌘Z')
    expect(comboText(0x0a, 'KC_Z', 'win', 'us')).toBe('Shift＋Win＋Z')
    expect(comboText(0x08, 'KC_LGUI', 'mac', 'us')).not.toMatch(/Win|LGui|LSA/)
  })
  it('Mac のレイヤーに Win を見せない', () => {
    expect(comboText(0, 'KC_LGUI', 'mac', 'us')).toBe('⌘')
  })
  it('JIS では [ が @ の絵', () => {
    expect(keySymbol('KC_LBRACKET', 'jis')).toBe('@')
    expect(keySymbol('KC_LBRACKET', 'us')).toBe('[')
  })
  it('LT は2つの顔', () => {
    expect(meaningOfName('LT1(KC_SPACE)')).toEqual({ kind: 'layer-tap', layer: 1, tap: { kind: 'basic', name: 'KC_SPACE', mods: 0 } })
  })
  it('安全な種類', () => {
    expect(isSafeMeaning(meaningOfName('LGUI(KC_Z)'))).toBe(true)
    expect(isSafeMeaning(meaningOfName('MO(2)'))).toBe(true)
    expect(isSafeMeaning(meaningOfName('QK_BOOT'))).toBe(false)
    expect(isSafeMeaning(meaningOfName('M0'))).toBe(false)
    expect(isSafeMeaning(meaningOfName('USER00'))).toBe(false)
    expect(isSafeMeaning(meaningOfName('0x7e05'))).toBe(false)
  })
})

describe('OS の札の切りかえ', () => {
  it('⌘C → Ctrl+C', () => {
    const r = convertForOs(parseShortcut('⌘C')!, 'mac', 'win')
    expect(r.combo).toEqual(parseShortcut('Ctrl+C'))
    expect(r.mismatch).toBeNull()
  })
  it('⌘Q は Alt+F4 と合わないので印', () => {
    const r = convertForOs(parseShortcut('⌘Q')!, 'mac', 'win')
    expect(r.mismatch?.id).toBe('quit')
  })
})
