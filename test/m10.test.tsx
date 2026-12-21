// @vitest-environment jsdom
// M10 の点検：へんなファイルは止まる・画面に出ないことば・Chrome 以外のお知らせ
import { readFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, cleanup, act } from '@testing-library/react'
import { buildDef } from '../src/core/vial-def'
import { parseVil, stateFromVil, VIL_MAX_LENGTH, vilHasMacroContent } from '../src/core/vil'
import { MemoryKV, setStorage } from '../src/core/storage'
import { meaningOf, isSafeMeaning } from '../src/core/keycodes/friendly'
import { session } from '../src/ui/session'
import { Top } from '../src/ui/screens/Top'
import { Toasts } from '../src/ui/components/Chrome'
import { setLang } from '../src/i18n'

const ROOT = resolve(__dirname, '..')
const at = (p: string) => join(ROOT, p)
const vilText = readFileSync(at('test/fixtures/kb16-yellow-default.vil'), 'utf8')
const def = buildDef(JSON.parse(readFileSync(at('test/fixtures/kb16-vial.json'), 'utf8')))

beforeEach(() => { setStorage(new MemoryKV()); setLang('ja') })
afterEach(() => cleanup())

describe('へんな .vil は止まる', () => {
  it('大きすぎるファイルは、読む前に止まる', () => {
    expect(() => parseVil('{' + ' '.repeat(VIL_MAX_LENGTH + 10) + '}')).toThrow()
  })

  it('<script> の入った名前は、知らない名前として止まり、画面には文字のまま出る（動かない）', () => {
    const raw = JSON.parse(vilText)
    raw.layout[0][0][0] = '<script>alert(1)</script>'
    act(() => session.openForTest(stateFromVil(def, parseVil(vilText)), {}, 'map'))
    const before = session.get().work!.keymap[0][0][0]
    act(() => session.loadVilText(JSON.stringify(raw)))
    expect(session.get().work!.keymap[0][0][0]).toBe(before)
    const { container } = render(<Toasts />)
    expect(container.textContent).toContain('読めないキー')
    expect(container.querySelector('script')).toBeNull()
  })

  it('マクロの入った .vil：マクロの中身は入れず、マクロのキーは「OK が要るほう」になる', () => {
    const raw = JSON.parse(vilText)
    raw.macro[0] = [['text', 'secret-text']]
    raw.layout[0][0][0] = 'M0'
    const vil = parseVil(JSON.stringify(raw))
    expect(vilHasMacroContent(vil)).toBe(true)
    act(() => session.openForTest(stateFromVil(def, parseVil(vilText)), {}, 'map'))
    act(() => session.loadVilText(JSON.stringify(raw)))
    const st = session.get()
    expect(JSON.stringify(st.work!.macros)).not.toContain('secret-text')
    const ch = session.pendingChanges().find((c) => c.slot.kind === 'key' && c.slot.layer === 0 && c.slot.row === 0 && c.slot.col === 0)!
    expect(isSafeMeaning(meaningOf(ch.after, st.codec!))).toBe(false)
  })

  it('べつのキーボードの .vil は、お知らせが出る', () => {
    const raw = JSON.parse(vilText.replace(/"uid": \d+/, '"uid": 12345'))
    act(() => session.openForTest(stateFromVil(def, parseVil(vilText)), {}, 'map'))
    act(() => session.loadVilText(JSON.stringify(raw)))
    const { container } = render(<Toasts />)
    expect(container.textContent).toContain('べつのキーボード')
  })
})

describe('画面のことば', () => {
  it('「ファームウェア」は、どのことばの辞書にもガイドにもない', () => {
    for (const f of ['src/i18n/ja.json', 'src/i18n/en.json', 'src/i18n/zh-Hant.json',
      ...['ja', 'en', 'zh-Hant'].flatMap((l) => ['01', '02', '03', '04'].map((c) => `src/content/guide/${l}/${c}.md`))]) {
      expect(readFileSync(at(f), 'utf8'), f).not.toMatch(/ファームウェア|firmware|韌體|固件/i)
    }
  })

  it('Chrome・Edge でないときは、やさしいお知らせが出る（見学はできる）', () => {
    // jsdom には navigator.hid がない＝Safari・Firefox と同じ
    const { container } = render(<Top />)
    expect(container.querySelector('.vg-no-hid')).not.toBeNull()
    expect(container.querySelector<HTMLButtonElement>('.vg-start-button')!.disabled).toBe(true)
    expect(container.querySelector<HTMLButtonElement>('.vg-demo-link')!.disabled).toBe(false)
  })
})
