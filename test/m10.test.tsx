// @vitest-environment jsdom
// M10 の点検：へんなファイルは止まる・画面に出ないことば・Chrome 以外のお知らせ
import { readFileSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, cleanup, act, fireEvent } from '@testing-library/react'
import { buildDef } from '../src/core/vial-def'
import { exportVil, parseVil, stateFromVil, VIL_MAX_LENGTH, vilHasMacroContent } from '../src/core/vil'
import { MemoryKV, setStorage } from '../src/core/storage'
import { saveExtra } from '../src/core/checkpoint'
import { readKeyboard } from '../src/core/device'
import { meaningOf, isSafeMeaning } from '../src/core/keycodes/friendly'
import { session } from '../src/ui/session'
import { Top } from '../src/ui/screens/Top'
import { Legal } from '../src/ui/screens/Docs'
import { MockKeyboard, MOCK_EXTRA } from '../src/transport/mock/mock-device'
import { Transport, TimeoutError } from '../src/transport/transport'
import { Paths } from '../src/ui/screens/Paths'
import { MapWords } from '../src/ui/screens/MapWords'
import { MapNormal } from '../src/ui/screens/MapNormal'
import { searchShortcuts } from '../src/core/keycodes/shortcut'
import { Toasts, Footer } from '../src/ui/components/Chrome'
import { setLang, t } from '../src/i18n'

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

describe('Option / Alt は、レイヤーの OS の名前で出る', () => {
  for (const lang of ['ja', 'en', 'zh-Hant'] as const) for (const os of ['mac', 'win'] as const) it(`${lang}・${os}：その OS の名前だけが出て、押すと左 Option / Alt が入る`, async () => {
    setLang(lang)
    await act(async () => { await session.disconnect(); await session.startDemo() })
    act(() => { session.go('map'); session.setLayerOs(0, os); session.select({ kind: 'key', layer: 0, row: 0, col: 0 }) })
    const { container } = render(<MapNormal />)
    const [mine, other] = os === 'mac' ? [/Option|オプション/, /Alt/] : [/Alt/, /Option|オプション/]
    const mods = container.querySelector('.vg-mods')!.textContent!
    expect(mods).toMatch(mine)
    expect(mods).not.toMatch(other)
    expect(/[⌃⌥⇧⌘]/.test(container.querySelector('.vg-mods')!.parentElement!.textContent!)).toBe(os === 'mac')
    act(() => { fireEvent.click(container.querySelectorAll('.vg-way--pick .vg-picker-tab')[8]) })
    const picks = [...container.querySelectorAll('.vg-way--pick .vg-pick')]
    expect(picks.filter((b) => other.test(b.textContent! + b.getAttribute('title'))).length).toBe(0)
    const alts = picks.filter((b) => mine.test(b.textContent!))
    expect(alts.length).toBe(2)
    act(() => { fireEvent.click(alts[0]) })
    expect(session.get().work!.keymap[0][0][0]).toBe(0xe2)
    await act(async () => { await session.disconnect() })
  })
  it('検索でも Alt が出る', () => {
    for (const q of ['alt', 'Alt', 'option']) expect(JSON.stringify(searchShortcuts(q, 'jis', {})), q).toContain('KC_LALT')
  })
})

describe('鍵を開けるときのバー', () => {
  const mock = () => (session as unknown as { mock: MockKeyboard }).mock
  const wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)) })
  const start = async () => {
    await act(async () => { await session.disconnect(); await session.startDemo({ locked: true }); await session.refreshLock() })
    act(() => session.go('map'))
    return render(<MapNormal />).container
  }
  const bar = (c: HTMLElement) => c.querySelector('.vg-lock-bar')
  const now = (c: HTMLElement) => Number(bar(c)!.getAttribute('aria-valuenow'))
  afterEach(async () => { await act(async () => { await session.disconnect() }) })

  it('ボタンでバーが出て、押すと進み、離すと0に戻り、最後まで押すと開く', async () => {
    const c = await start()
    expect(bar(c)).toBeNull()
    act(() => { fireEvent.click(c.querySelector('.vg-lock-start')!) })
    await wait(300)
    expect(now(c)).toBe(0)
    mock().pressed = new Set(mock().unlockKeys)
    await wait(300)
    expect(now(c)).toBeGreaterThan(0)
    expect(c.querySelector('.vg-lock-now')!.textContent).toContain('そのまま')
    mock().pressed = new Set(['0,0'])
    await wait(300)
    expect(now(c)).toBe(0)
    mock().pressed = new Set(mock().unlockKeys)
    await wait(1200)
    expect(session.get().lock!.unlocked).toBe(true)
    expect(session.get().unlock).toBeNull()
    expect(c.querySelector('.vg-lock-guide')).toBeNull()
    expect(c.querySelectorAll('.vg-key--lock').length).toBe(0)
  })

  it('開けているとちゅうは保存しない。本体にも書かない', async () => {
    await start()
    act(() => { void session.unlock() })
    await wait(200)
    const before = mock().writes.length
    const slot = { kind: 'key', layer: 0, row: 0, col: 0 } as const
    let r = ''
    await act(async () => { r = await session.saveToDevice([{ slot, before: 0, after: 4 }]) })
    expect(r).toBe('none')
    expect(mock().writes.length).toBe(before)
    expect(session.get().toasts.some((x) => x.key === 'lock.busy')).toBe(true)
  })

  it('とちゅうで切ると、抜き差しの案内が出て、待つのも終わる', async () => {
    await start()
    let done: boolean | null = null
    act(() => { void session.unlock().then((v) => { done = v }) })
    await wait(200)
    await act(async () => { await session.disconnect() })
    await wait(300)
    expect(done).toBe(false)
    expect(session.get().unlock).toBeNull()
    expect(session.get().toasts.some((x) => x.key === 'lock.replug')).toBe(true)
  })

  it('とちゅうで止まったままの子は、中身を読まずに抜き差しの案内を出す', async () => {
    await act(async () => { await session.disconnect() })
    const m = new MockKeyboard({ locked: true })
    m.unlockInProgress = true
    await act(async () => { await (session as unknown as { begin(t: Transport, s: 'mock', n: string): Promise<void> }).begin(new Transport(m), 'mock', 'x') })
    expect(session.get().work).toBeNull()
    expect(session.get().toasts.some((x) => x.key === 'lock.replug')).toBe(true)
  })

  it('知らないうちに開いていた子には、始める命令を送らない', async () => {
    await start()
    mock().locked = false
    let ok = false
    await act(async () => { ok = await session.unlock() })
    expect(ok).toBe(true)
    expect(mock().unlockInProgress).toBe(false)
    expect(session.get().lock!.inProgress).toBe(false)
  })

  it('返事が来なくなって状態も聞けないときは、保存をことわりつづける', async () => {
    const c = await start()
    const t = (session as unknown as { transport: Transport }).transport
    const real = t.request.bind(t)
    let sent = false
    t.request = (b) => { if (b[1] === 0x06) { sent = true; return real(b) } return sent ? Promise.reject(new TimeoutError()) : real(b) }
    let ok = true
    await act(async () => { ok = await session.unlock() })
    expect(ok).toBe(false)
    expect(session.get().unlock).toBeNull()
    let r = ''
    await act(async () => { r = await session.saveToDevice([{ slot: { kind: 'key', layer: 0, row: 0, col: 0 }, before: 0, after: 4 }]) })
    expect(r).toBe('none')
    expect(session.get().toasts.some((x) => x.key === 'lock.busy')).toBe(true)
    expect(c.querySelector('.vg-lock-now')!.textContent).toContain('抜き差し')
  })

  it('「ことばでマッピング」に移っても、開けているとちゅうのバーが見える', async () => {
    await start()
    cleanup()
    act(() => session.go('words'))
    const { container } = render(<MapWords />)
    expect(container.querySelector('.vg-lock-guide')).toBeNull()
    act(() => { void session.unlock() })
    await wait(200)
    expect(bar(container)).not.toBeNull()
  })
})

describe('はじめてつないだときの案内', () => {
  for (const lang of ['ja', 'en', 'zh-Hant'] as const) it(`${lang}：選ぶのは2つだけで、「このまま始める」が先。押すと閉じる`, async () => {
    setLang(lang)
    await act(async () => { await session.disconnect(); await session.startDemo() })
    act(() => { (session as unknown as { set(p: object): void }).set({ firstPrompt: true }) })
    const { container } = render(<Paths />)
    const buttons = [...container.querySelectorAll('.vg-first button')]
    expect(buttons.length).toBe(2)
    expect(buttons[0].classList.contains('vg-first-start')).toBe(true)
    expect(document.activeElement).toBe(buttons[0])
    expect(container.querySelector('.vg-first')!.textContent).not.toMatch(/first\./)
    act(() => { fireEvent.click(buttons[0]) })
    expect(container.querySelector('.vg-first')).toBeNull()
    await act(async () => { await session.disconnect() })
  })
})

it('画面で使っていることばは、3つの辞書にぜんぶある', () => {
  const files = readdirSync(at('src'), { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f))
  const used = new Set<string>()
  for (const f of files) {
    const src = readFileSync(join(ROOT, 'src', f), 'utf8')
    for (const m of src.matchAll(/(?:\bt|\.toast)\('([a-zA-Z]+\.[A-Za-z0-9_]+)'|(?:label|desc)="([a-z]+\.[A-Za-z0-9_]+)"/g)) used.add(m[1] ?? m[2])
  }
  expect(used.size).toBeGreaterThan(100)
  for (const l of ['ja', 'en', 'zh-Hant']) {
    const d = JSON.parse(readFileSync(at(`src/i18n/${l}.json`), 'utf8'))
    expect([...used].filter((k) => { const [a, b] = k.split('.'); return typeof d[a]?.[b] !== 'string' }), l).toEqual([])
  }
})

describe('見学用のキーボードの名前と、残り時間の文', () => {
  it('名前は、ことばを変えると画面もファイル名も変わる', async () => {
    setLang('ja')
    await act(async () => { await session.disconnect(); await session.startDemo() })
    const { container } = render(<Paths />)
    for (const [lang, name] of [['ja', 'DollyHEX Pad（見学用）'], ['en', 'DollyHEX Pad (demo)'], ['zh-Hant', 'DollyHEX Pad（示範用）']] as const) {
      act(() => { setLang(lang) })
      expect(container.querySelector('.vg-device-name')!.textContent).toBe(name)
      expect(session.shownName()).toBe(name)
    }
    expect(new MockKeyboard().productName).toBe('DollyHEX Pad（見学用）')
    await act(async () => { await session.disconnect() })
  })
  it('英語の残り時間は、1 でも 6 でも正しい書きかた', () => {
    for (const n of [1, 6]) expect(t('lock.hold', { n }, 'en')).toBe(`Keep holding — about ${n} sec left`)
  })
})

describe('見学用のキーボードのレイヤー名', () => {
  const NAMES = {
    ja: ['クリスタ', 'CapCut', 'Mac ふだん', 'Windows'],
    en: ['Clip Studio', 'CapCut', 'Mac everyday', 'Windows'],
    'zh-Hant': ['CLIP STUDIO', 'CapCut', 'Mac 日常', 'Windows'],
  } as const
  const LS = ['ja', 'en', 'zh-Hant'] as const
  const names = () => session.get().extra.layer_names
  // extra は保存されるので、毎回まっさらな入れものから始める
  beforeEach(async () => { await session.disconnect(); setStorage(new MemoryKV()) })
  afterEach(async () => { await session.disconnect(); setLang('ja') })

  it('日本語の名前は、はじめの名前と同じ', () => { expect(MOCK_EXTRA.layer_names).toEqual([...NAMES.ja]) })
  for (const l of LS) it(`${l} で始めると、${l} の名前`, async () => {
    setLang(l)
    await session.startDemo()
    expect(names()).toEqual(NAMES[l])
  })
  it('見学のとちゅうで切りかえても、始めなおしても変わる', async () => {
    setLang('ja')
    await session.startDemo()
    for (const l of [...LS, ...LS]) { setLang(l); expect(names()).toEqual(NAMES[l]) }
    session.setLayerName(1, 'CapCut')  // 中文の名前のまま保存される
    await session.disconnect()
    setLang('en')
    await session.startDemo()
    expect(names()).toEqual(NAMES.en)
  })
  it('自分で付けた名前は、変わらない', async () => {
    setLang('ja')
    await session.startDemo()
    session.setLayerName(0, 'お絵かき')
    session.setLayerName(1, 'クリスタ')
    setLang('en')
    expect(names()).toEqual(['お絵かき', 'クリスタ', 'Mac everyday', 'Windows'])
  })
  it('ほかのキーボードのファイルを読みこんだら、名前は変わらない', async () => {
    setLang('ja')
    await session.startDemo()
    const { state } = await readKeyboard(new Transport(new MockKeyboard()))
    session.loadVilText(exportVil({ ...state, uid: '1234567890' }, { layer_names: ['クリスタ', '', 'Mac ふだん'] }), true)
    setLang('en')
    expect(names()).toEqual(['クリスタ', '', 'Mac ふだん'])
  })
  it('本物のキーボードの名前には、さわらない', async () => {
    setLang('ja')
    const kv = new MemoryKV()
    setStorage(kv)
    const port = new MockKeyboard()
    const { state } = await readKeyboard(new Transport(new MockKeyboard()))
    await saveExtra(kv, state.uid, { layer_names: [...NAMES.ja] })
    await (session as unknown as { begin(t: Transport, s: string, n: string): Promise<void> }).begin(new Transport(port), 'device', 'KB16')
    expect(session.get().source).toBe('device')
    for (const l of LS) { setLang(l); expect(names()).toEqual(NAMES.ja) }
  })
})

it('＋つきの長いショートカットとレイヤーの名前は、小さめの字のクラスになる', async () => {
  setLang('ja')
  setStorage(new MemoryKV())
  await act(async () => { await session.disconnect(); await session.startDemo() })
  act(() => { session.go('map'); session.setLayer(3) })
  const { container } = render(<MapNormal />)
  const big = (text: string) => [...container.querySelectorAll('.vg-key .vg-key-big')].find((e) => e.textContent === text)!
  expect(big('Alt＋F4').className).toContain('vg-key-big--combo')
  expect(big('Win').className).toBe('vg-key-big')
  act(() => { session.setLayer(0) })
  expect(big('クリスタ').className).toContain('vg-key-big--name')
  expect(big('⌘Z').className).toBe('vg-key-big')
  await act(async () => { await session.disconnect() })
})
