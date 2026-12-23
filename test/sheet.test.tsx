// @vitest-environment jsdom
// チートシート・メモ・アイコンのテスト（追加乗務 1221 の 6 章）
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { resolve, join } from 'node:path'

const ROOT = resolve(__dirname, '..')
const at = (p: string) => join(ROOT, p)
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, cleanup, act, fireEvent } from '@testing-library/react'
import { buildDef } from '../src/core/vial-def'
import { exportVil, parseVil, stateFromVil } from '../src/core/vil'
import { MemoryKV, setStorage } from '../src/core/storage'
import { loadExtra, saveExtra } from '../src/core/checkpoint'
import { isLayerEmpty } from '../src/core/keymap'
import { readKeyboard } from '../src/core/device'
import { Transport } from '../src/transport/transport'
import { MockKeyboard, MOCK_EXTRA } from '../src/transport/mock/mock-device'
import { session } from '../src/ui/session'
import { Sheet, sheetKeyText, plusCombo } from '../src/ui/screens/Sheet'
import { setLang } from '../src/i18n'

const vilText = readFileSync(at('test/fixtures/kb16-yellow-default.vil'), 'utf8')
const def = buildDef(JSON.parse(readFileSync(at('test/fixtures/kb16-vial.json'), 'utf8')))
const yellow = () => stateFromVil(def, parseVil(vilText))
const css = readFileSync(at('src/styles/base.css'), 'utf8')

beforeEach(() => {
  setStorage(new MemoryKV())
  setLang('ja')
})
afterEach(() => cleanup())

describe('メモとアイコンの保存', () => {
  it('キーボードごとに分かれて、混ざらない', async () => {
    const kv = new MemoryKV()
    await saveExtra(kv, '111', { notes: { 'k:0:0:0': 'ペン' }, icons: { 'k:0:0:0': 'Pencil' } })
    await saveExtra(kv, '222', { notes: { 'k:0:0:0': '消しゴム' }, icons: { 'k:0:0:0': 'Eraser' } })
    expect((await loadExtra(kv, '111'))?.notes?.['k:0:0:0']).toBe('ペン')
    expect((await loadExtra(kv, '222'))?.icons?.['k:0:0:0']).toBe('Eraser')
    expect(await loadExtra(kv, '333')).toBeFalsy()
  })

  it('書き出し → 読みこみで、メモとアイコン（ながおしの分も）が戻る', () => {
    const st = yellow()
    const extra = { notes: { 'k:0:0:0': 'コピー', 'e:1:0:1': '音を上げる' }, icons: { 'k:0:0:0': 'Copy', 'k:0:1:0:h': 'Layers' }, nickname: 'イエロー' }
    const back = parseVil(exportVil(st, extra))
    expect(back.extra.notes).toEqual(extra.notes)
    expect(back.extra.icons).toEqual(extra.icons)
    expect(back.extra.nickname).toBe('イエロー')
  })

  it('おかしな目印や長すぎるメモは、読みこみで落とす', () => {
    const raw = JSON.parse(vilText)
    raw.vary_gear = { notes: { 'k:0:0:0': 'あ'.repeat(500), '__proto__': 'x', 'k:0:0': 'y' }, icons: { 'k:0:0:0': 'Copy' } }
    const back = parseVil(JSON.stringify(raw))
    expect(Object.keys(back.extra.notes ?? {})).toEqual(['k:0:0:0'])
    expect(back.extra.notes?.['k:0:0:0'].length).toBe(200)
  })
})

describe('チートシートの絵', () => {
  it('空っぽのレイヤーは、はじめから外れている（イエローの見本・20レイヤー）', () => {
    const st = yellow()
    const nonEmpty = Array.from({ length: st.layers }, (_, l) => l).filter((l) => !isLayerEmpty(st, l))
    act(() => session.openForTest(st, {}))
    const { container } = render(<Sheet />)
    const sheets = container.querySelectorAll('.vg-sheet')
    expect(st.layers).toBe(20)
    expect(sheets.length).toBe(nonEmpty.length)
    expect(sheets.length).toBeLessThan(20)
    // えらび直せる：チェックを入れると増える
    const empty = Array.from({ length: st.layers }, (_, l) => l).find((l) => isLayerEmpty(st, l))!
    const boxes = container.querySelectorAll<HTMLInputElement>('.vg-sheet-layer-pick input')
    act(() => { fireEvent.click(boxes[empty]) })
    expect(container.querySelectorAll('.vg-sheet').length).toBe(nonEmpty.length + 1)
  })

  it('LT のキーは、ふたつの顔（たたく・ながおし）で出る', async () => {
    const mock = new MockKeyboard()
    const { state } = await readKeyboard(new Transport(mock))
    act(() => session.openForTest(state, structuredClone(MOCK_EXTRA)))
    const { container } = render(<Sheet />)
    const lt = container.querySelector('.vg-sheet-key--lt')!
    expect(lt).not.toBeNull()
    expect(lt.querySelector('.vg-sheet-key-tap')!.textContent).toContain('たたく')
    expect(lt.querySelector('.vg-sheet-key-tap')!.textContent).toContain('スペース')
    expect(lt.querySelector('.vg-sheet-key-hold')!.textContent).toContain('ながおし')
    expect(lt.querySelector('.vg-sheet-key-hold')!.textContent).toContain('CapCut')
  })

  it('マクロの中身は、どこにも描画されない（「マクロ①」とメモだけ）', async () => {
    const mock = new MockKeyboard()
    const { state } = await readKeyboard(new Transport(mock))
    expect(JSON.stringify(state.macros)).toContain('vg-secret')
    const extra = structuredClone(MOCK_EXTRA) as Record<string, unknown>
    act(() => session.openForTest(state, extra))
    const { container } = render(<Sheet />)
    const html = container.innerHTML
    expect(html).not.toContain('vg-secret')
    expect(html).toContain('マクロ①')
  })

  it('メモがあれば大きく、キーの中身はやさしく小さく（⌘＋C）', () => {
    expect(plusCombo('⌘C')).toBe('⌘＋C')
    expect(plusCombo('⇧⌘Z')).toBe('⇧＋⌘＋Z')
    const k = sheetKeyText({ big: '⌘C', small: 'コピー', kind: 'basic' }, 'うつす')
    expect(k.memo).toBe('うつす')
    expect(k.sub).toContain('⌘＋C')
    const n = sheetKeyText({ big: '⌘C', small: 'コピー', kind: 'basic' }, undefined)
    expect(n.memo).toBe('コピー')
    expect(n.sub).toBe('⌘＋C')
    expect(JSON.stringify(n)).not.toMatch(/KC_/)
  })

  it('アイコンをえらぶと保存され、別のキーボードには出ない', async () => {
    const st = yellow()
    act(() => session.openForTest(st, {}))
    const { container, unmount } = render(<Sheet />)
    act(() => { fireEvent.click(container.querySelector('.vg-sheet [data-slot="k:0:0:0"]')!) })
    const pencil = container.querySelector<HTMLButtonElement>('.vg-icon-choice[title="Undo2"]')!
    act(() => { fireEvent.click(pencil) })
    expect(session.get().extra.icons?.['k:0:0:0']).toBe('Undo2')
    expect(container.querySelector('.vg-sheet [data-slot="k:0:0:0"] svg')).not.toBeNull()
    unmount()
    // べつの uid の子をひらくと、アイコンはない
    const other = { ...yellow(), uid: '42' }
    act(() => session.openForTest(other, {}))
    const r2 = render(<Sheet />)
    expect(r2.container.querySelector('.vg-sheet [data-slot="k:0:0:0"] svg')).toBeNull()
  })
})

describe('印刷とビルド', () => {
  it('印刷用のスタイルで、ボタンとメニューが消える・A4よこ', () => {
    const print = css.slice(css.indexOf('@media print'))
    expect(print).toMatch(/size:\s*A4 landscape/)
    expect(print).toMatch(/\.vg-header[^{]*\.vg-footer[^{]*button[^{]*\{\s*display:\s*none !important/)
    expect(print).toMatch(/break-after:\s*page/)
  })

  it('ビルド成果物に、外の URL を読みにいくものがない', () => {
    const dist = at('dist')
    if (!existsSync(dist)) return // ビルド前は M10 の点検で確かめる
    const files = readdirSync(dist, { recursive: true }) as string[]
    for (const f of files.filter((x) => /\.(js|css|html)$/.test(x))) {
      const text = readFileSync(join(dist, f), 'utf8')
      // 読みこみ（src・href・url()・import・fetch）で http(s) を使っていないこと
      expect(text, f).not.toMatch(/(src|href)\s*=\s*["']https?:\/\/(?!github\.com\/DollyHEX)/)
      expect(text, f).not.toMatch(/url\(\s*["']?https?:/)
      expect(text, f).not.toMatch(/@import\s+["']?https?:/)
      expect(text, f).not.toMatch(/fetch\(\s*["']https?:/)
    }
  })
})

it('せまい画面の並びは画面だけに効かせ、印刷の A4 には効かせない', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/styles/base.css'), 'utf8')
  const at = css.indexOf('.vg-sheet { aspect-ratio: auto; padding')
  expect(at).toBeGreaterThan(0)
  expect(css.slice(css.lastIndexOf('@media', at), at)).toContain('@media screen and (max-width: 959px)')
  expect(css).toContain('.vg-sheet-scroll { display: contents; }')
})

it('細いスマホ（320px）で画面が横に広がらないよう、デバイスの札と規約の長い文字は折り返す', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/styles/base.css'), 'utf8')
  const rule = (sel: string) => css.slice(css.indexOf(`${sel} {`), css.indexOf('}', css.indexOf(`${sel} {`)))
  expect(rule('.vg-device-pill')).toContain('flex-wrap: wrap')
  expect(rule('.vg-doc')).toContain('overflow-wrap: anywhere')
  // ことばのボタンは「日本／語」のように途中で折らない
  expect(rule('.vg-lang-button')).toContain('white-space: nowrap')
})

it('ツマミの「↺」「↻」は、角のまるみで欠けない上のまん中に置く', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/styles/base.css'), 'utf8')
  for (const sel of ['.vg-key-dir', '.vg-sheet-key-dir']) {
    const at = css.indexOf(`${sel} {`)
    const rule = css.slice(at, css.indexOf('}', at))
    expect(rule).toContain('left: 0; right: 0; text-align: center')
  }
})

it('キーの字は、ひらがなのあとにカタカナ・漢字が来る所で折れるようにする（字は変えない）', async () => {
  const { memoParts } = await import('../src/ui/screens/Sheet')
  expect(memoParts('上へスクロール')).toEqual(['上へ', 'スクロール'])
  expect(memoParts('アプリを終わる')).toEqual(['アプリを', '終わる'])
  expect(memoParts('音を小さく')).toEqual(['音を', '小さく'])
  // 「お」「ご」のあとでは分けない
  expect(memoParts('お知らせ')).toEqual(['お知らせ'])
  expect(memoParts('ご飯')).toEqual(['ご飯'])
  // ひらがなだけ・英語・中文・記号は分けない
  for (const x of ['もどす', 'Scroll up', '向上捲動', 'Ctrl＋Shift＋Z', '']) expect(memoParts(x)).toEqual([x])
  expect(memoParts('音をお知らせ')).toEqual(['音をお知らせ'])
  expect(memoParts('（お知らせ）')).toEqual(['（お知らせ）'])
  // 送りがな1字のあとでは分けない（ことばのまん中で折らない）
  for (const x of ['取り消し', '貼り付け', '切り取り', '巻き戻し', '消しゴム']) expect(memoParts(x)).toEqual([x])
  expect(memoParts('音を切り替える')).toEqual(['音を', '切り替える'])
  // のこりが1字だけになる所では分けない
  expect(memoParts('次の曲')).toEqual(['次の曲'])
  expect(memoParts('上へスクロール（⇡）')).toEqual(['上へ', 'スクロール（⇡）'])
  // つなぐと元の字にもどる
  for (const x of ['再生・一時停止', '新しいタブを開く', 'レイヤーへ切りかえ']) expect(memoParts(x).join('')).toBe(x)
})
