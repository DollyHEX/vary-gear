// @vitest-environment jsdom
// M10 の点検：へんなファイルは止まる・画面に出ないことば・Chrome 以外のお知らせ
import { readFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, cleanup, act, fireEvent } from '@testing-library/react'
import { buildDef } from '../src/core/vial-def'
import { parseVil, stateFromVil, VIL_MAX_LENGTH, vilHasMacroContent } from '../src/core/vil'
import { MemoryKV, setStorage } from '../src/core/storage'
import { meaningOf, isSafeMeaning } from '../src/core/keycodes/friendly'
import { session } from '../src/ui/session'
import { Top } from '../src/ui/screens/Top'
import { Legal } from '../src/ui/screens/Docs'
import { MapNormal } from '../src/ui/screens/MapNormal'
import { searchShortcuts } from '../src/core/keycodes/shortcut'
import { Toasts, Footer } from '../src/ui/components/Chrome'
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

describe('VG002：印刷のひとこと・翻訳の札', () => {
  const dict = (l: string) => JSON.parse(readFileSync(at(`src/i18n/${l}.json`), 'utf8'))
  it('印刷のひとことが3つのことばにある', () => {
    for (const l of ['ja', 'en', 'zh-Hant']) expect(dict(l).sheet.printHint, l).toBeTruthy()
  })
  it('@page は @media print の外（トップレベル）にもある', () => {
    const css = readFileSync(at('src/styles/base.css'), 'utf8')
    const outside = css.replace(/@media print\s*\{(?:[^{}]|\{[^{}]*\})*\}/g, '')
    expect(outside).toMatch(/@page\s*\{\s*size:\s*A4 landscape/)
  })
  it('「この翻訳は見直し前です」の札は、どのことばにも出ない', () => {
    for (const l of ['ja', 'en', 'zh-Hant'] as const) {
      setLang(l)
      const { container } = render(<Footer />)
      expect(container.textContent).not.toMatch(/見直し前|not been reviewed|尚未經過審閱/)
      cleanup()
    }
    for (const l of ['en', 'zh-Hant']) for (const c of ['01', '02', '03', '04']) {
      expect(readFileSync(at(`src/content/guide/${l}/${c}.md`), 'utf8')).not.toMatch(/not been reviewed|尚未經過審閱/)
    }
  })
  it('規約・プライバシーの「下書き（専門家の確認前）」の帯は残っている', () => {
    for (const l of ['ja', 'en', 'zh-Hant'] as const) for (const kind of ['terms', 'privacy'] as const) {
      setLang(l)
      const { container } = render(<Legal kind={kind} />)
      const banner = Object.values(dict(l)).map((o) => (o as Record<string, string>).draftBanner).find(Boolean)
      expect(banner, l).toBeTruthy()
      expect(container.textContent, `${l} ${kind}`).toContain(banner)
      cleanup()
    }
  })
})

describe('鍵の案内：押すキーがかならず光る', () => {
  for (const pressSelect of [false, true]) it(`案内が出ていれば、鍵のキーが光る（押してえらぶ：${pressSelect ? 'オン' : 'オフ'}）`, async () => {
    await act(async () => { await session.disconnect(); await session.startDemo({ locked: true }); await session.refreshLock() })
    act(() => { session.go('map'); session.setPressSelect(pressSelect) })
    const { container } = render(<MapNormal />)
    expect(container.querySelector('.vg-lock-guide')).not.toBeNull()
    expect(container.querySelectorAll('.vg-key--lock').length).toBe(session.get().lock!.keys.length)
    act(() => session.setPressSelect(false))
    await act(async () => { await session.disconnect() })
  })
  it('鍵が開いていれば、案内も光るキーも出ない', async () => {
    await act(async () => { await session.disconnect(); await session.startDemo({ locked: false }); await session.refreshLock() })
    act(() => session.go('map'))
    const { container } = render(<MapNormal />)
    expect(container.querySelector('.vg-lock-guide')).toBeNull()
    expect(container.querySelectorAll('.vg-key--lock').length).toBe(0)
  })
})

describe('Alt が見つかる', () => {
  for (const lang of ['ja', 'en', 'zh-Hant'] as const) for (const os of ['mac', 'win'] as const) it(`${lang}・${os}：修飾キーに Alt の字があり、押すと左 Alt が入る`, async () => {
    setLang(lang)
    await act(async () => { await session.disconnect(); await session.startDemo() })
    act(() => { session.go('map'); session.setLayerOs(0, os); session.select({ kind: 'key', layer: 0, row: 0, col: 0 }) })
    const { container } = render(<MapNormal />)
    expect(container.querySelector('.vg-mods')!.textContent).toContain('Alt')
    act(() => { fireEvent.click(container.querySelectorAll('.vg-way--pick .vg-picker-tab')[8]) })
    const alts = [...container.querySelectorAll('.vg-way--pick .vg-pick')].filter((b) => b.textContent!.includes('Alt'))
    expect(alts.length).toBe(2)
    act(() => { fireEvent.click(alts[0]) })
    expect(session.get().work!.keymap[0][0][0]).toBe(0xe2)
    await act(async () => { await session.disconnect() })
  })
  it('検索でも Alt が出る', () => {
    for (const q of ['alt', 'Alt', 'option']) expect(JSON.stringify(searchShortcuts(q, 'jis', {})), q).toContain('KC_LALT')
  })
})
