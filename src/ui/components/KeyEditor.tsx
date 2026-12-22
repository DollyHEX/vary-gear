// SPDX-License-Identifier: GPL-2.0-or-later
// えらんだキーの係：キーの入れかた3つ（ことばで書く／ショートカットを組み立てる／一覧からえらぶ）＋検索＋レイヤーの5つのことば
import { useEffect, useMemo, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { t, useLang, section } from '../../i18n'
import { session, useSession } from '../session'
import { getSlot, slotId, type KeySlot } from '../../core/keymap'
import { BASIC, MOD, modSymbols, type KeyCategory, type Os } from '../../core/keycodes/friendly'
import { comboToCode, parseShortcut, searchShortcuts, SHORTCUTS, type Combo } from '../../core/keycodes/shortcut'
import { addressOf, buildAddresses, dialNumber } from '../../core/address'
import { faceOf, layerLabel, type Face, type FaceCtx } from '../keyface'
import { IconPicker } from '../screens/Sheet'

/** KeyboardEvent.code（キーの場所）→ .vil の名前 */
export function codeToKc(code: string): string | null {
  let m = /^Key([A-Z])$/.exec(code)
  if (m) return `KC_${m[1]}`
  m = /^Digit([0-9])$/.exec(code)
  if (m) return `KC_${m[1]}`
  m = /^Numpad([0-9])$/.exec(code)
  if (m) return `KC_KP_${m[1]}`
  m = /^F([0-9]{1,2})$/.exec(code)
  if (m && +m[1] <= 24) return `KC_F${m[1]}`
  const map: Record<string, string> = {
    Enter: 'KC_ENTER', Escape: 'KC_ESCAPE', Backspace: 'KC_BSPACE', Tab: 'KC_TAB', Space: 'KC_SPACE', Delete: 'KC_DELETE',
    Insert: 'KC_INSERT', Home: 'KC_HOME', End: 'KC_END', PageUp: 'KC_PGUP', PageDown: 'KC_PGDOWN',
    ArrowLeft: 'KC_LEFT', ArrowRight: 'KC_RIGHT', ArrowUp: 'KC_UP', ArrowDown: 'KC_DOWN', CapsLock: 'KC_CAPSLOCK',
    Minus: 'KC_MINUS', Equal: 'KC_EQUAL', BracketLeft: 'KC_LBRACKET', BracketRight: 'KC_RBRACKET', Backslash: 'KC_BSLASH',
    Semicolon: 'KC_SCOLON', Quote: 'KC_QUOTE', Backquote: 'KC_GRAVE', Comma: 'KC_COMMA', Period: 'KC_DOT', Slash: 'KC_SLASH',
    IntlRo: 'KC_RO', IntlYen: 'KC_JYEN', IntlBackslash: 'KC_NONUS_BSLASH', Lang1: 'KC_LANG1', Lang2: 'KC_LANG2',
    KanaMode: 'KC_KANA', Convert: 'KC_HENK', NonConvert: 'KC_MHEN',
    NumpadAdd: 'KC_KP_PLUS', NumpadSubtract: 'KC_KP_MINUS', NumpadMultiply: 'KC_KP_ASTERISK', NumpadDivide: 'KC_KP_SLASH',
    NumpadEnter: 'KC_KP_ENTER', NumpadDecimal: 'KC_KP_DOT', NumpadEqual: 'KC_KP_EQUAL', NumpadComma: 'KC_KP_COMMA', NumLock: 'KC_NUMLOCK',
    PrintScreen: 'KC_PSCREEN', ScrollLock: 'KC_SCROLLLOCK', Pause: 'KC_PAUSE', ContextMenu: 'KC_APPLICATION',
    ControlLeft: 'KC_LCTRL', ShiftLeft: 'KC_LSHIFT', AltLeft: 'KC_LALT', MetaLeft: 'KC_LGUI',
    ControlRight: 'KC_RCTRL', ShiftRight: 'KC_RSHIFT', AltRight: 'KC_RALT', MetaRight: 'KC_RGUI',
  }
  return map[code] ?? null
}

/** 長い字はキー（64px）におさまる大きさにする：レイヤーの名前と、「Ctrl＋Shift＋Z」のような＋つき */
function bigClass(face: Face): string {
  if (face.kind === 'layer') return 'vg-key-big vg-key-big--name'
  return /.＋./.test(face.big) ? 'vg-key-big vg-key-big--combo' : 'vg-key-big'
}

export function KeyFaceView({ face }: { face: Face }) {
  if (face.tap && face.hold) {
    return (
      <>
        <span className={bigClass(face.tap)}>{face.tap.big}</span>
        <span className="vg-key-small">{t('map.hold')}：{face.hold.big}</span>
      </>
    )
  }
  return (
    <>
      <span className={bigClass(face)}>{face.big}</span>
      {face.small && <span className="vg-key-small">{face.small}</span>}
      {face.numpad && face.small !== t('map.numpad') && <span className="vg-key-numpad">{t('map.numpad')}</span>}
    </>
  )
}

function slotTitle(slot: KeySlot, addr: string, ctx: FaceCtx): string {
  if (slot.kind === 'encoder') {
    const n = dialNumber(ctx.def, slot.idx)
    return `${addr}・${t(slot.dir === 0 ? 'map.dialLeft' : 'map.dialRight', { n })}`
  }
  return addr
}

const PICK_TABS: (KeyCategory | 'shortcut')[] = ['shortcut', 'letter', 'number', 'symbol', 'edit', 'nav', 'func', 'numpad', 'mod', 'media', 'mouse', 'jp', 'special']

export function KeyEditor({ ctx }: { ctx: FaceCtx }) {
  useLang()
  const s = useSession()
  const work = s.work!
  const sel = s.selected
  const [query, setQuery] = useState('')
  const [mods, setMods] = useState(0)
  const [built, setBuilt] = useState<string | null>(null)
  const [tab, setTab] = useState<(typeof PICK_TABS)[number]>('shortcut')
  const [phrase, setPhrase] = useState<'TO' | 'MO' | 'TG' | 'FN' | 'DIAL' | 'LT' | null>(null)
  const [target, setTarget] = useState(1)
  const [askReturn, setAskReturn] = useState<number | null>(null)
  const addr = useMemo(() => buildAddresses(work.def), [work.def])
  const os: Os = ctx.os
  useEffect(() => { setMods(0); setBuilt(null); setAskReturn(null) }, [sel && slotId(sel)])

  if (!sel) return <div className="vg-panel vg-editor"><p>{t('map.selectKey')}</p></div>

  const slot: KeySlot = { ...sel, layer: s.layer }
  const code = getSlot(work, slot)
  const face = faceOf(code, ctx)
  const id = slotId(slot)
  const mism = s.mismatches[id]
  const note = s.extra.notes?.[id] ?? ''
  const codec = s.codec!

  const put = (c: number | null) => {
    if (c === null) return
    session.setKey(slot, c)
    session.toast('map.applied', 'ok')
  }
  const putName = (name: string) => put(codec.deserialize(name))
  const putCombo = (c: Combo) => put(comboToCode(c, codec))

  const scNames = section('sc')
  const results = query.trim() ? searchShortcuts(query, s.hostLayout, scNames) : []

  const onCapture = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    const kc = codeToKc(e.code)
    if (!kc) return
    if (['KC_LCTRL', 'KC_LSHIFT', 'KC_LALT', 'KC_LGUI', 'KC_RCTRL', 'KC_RSHIFT', 'KC_RALT', 'KC_RGUI'].includes(kc) && !built) return
    setBuilt(kc)
  }

  // 絵だけだと見つけにくいので名前もならべる。名前は OS ごとのもの（Mac は Option、Windows は Alt）だけにする
  const modDefs: [number, string][] = os === 'mac'
    ? [[MOD.CTRL, '⌃ Ctrl'], [MOD.ALT, '⌥ Option'], [MOD.SHIFT, '⇧ Shift'], [MOD.GUI, '⌘ Cmd']]
    : [[MOD.CTRL, 'Ctrl'], [MOD.ALT, 'Alt'], [MOD.SHIFT, 'Shift'], [MOD.GUI, 'Win']]

  const layers = Array.from({ length: work.layers }, (_, i) => i)
  const applyPhrase = () => {
    if (!phrase) return
    if (phrase === 'FN') { putName(target === 2 ? 'FN_MO23' : 'FN_MO13'); return }
    if (phrase === 'DIAL') return
    if (phrase === 'LT') {
      const tap = code >= 0 && code <= 0xff ? code : codec.value('KC_SPACE')!
      put(codec.deserialize(`LT(${Math.min(target, 15)}, ${codec.serialize(tap)})`))
      return
    }
    putName(`${phrase}(${target})`)
    if (phrase === 'TO') setAskReturn(target)
  }

  const pickItems = (() => {
    if (tab === 'shortcut') return SHORTCUTS.map((e) => ({ key: e.id, combo: parseShortcut(os === 'mac' ? e.mac : e.win)!, label: t(`sc.${e.id}`) }))
    const names = Object.keys(BASIC).filter((n) => BASIC[n].cat === tab || (tab === 'special' && (BASIC[n].cat === 'special' || BASIC[n].cat === 'layer')))
    return names.filter((n) => codec.value(n) !== undefined).map((n) => ({ key: n, combo: { mods: 0, name: n } as Combo, label: '' }))
  })()

  return (
    <div className="vg-panel vg-editor" aria-live="polite">
      <div className="vg-editor-now">
        <div className="vg-editor-cap"><KeyFaceView face={face} /></div>
        <div>
          <div className="vg-field-label">{t('map.selected')}・{slotTitle(slot, addressOf(addr, slot), ctx)}</div>
          <div><strong>{t('map.nowIn')}</strong>：{face.big || t('map.empty')} {face.small && `（${face.small}）`}</div>
          {face.kind === 'macro' && <div className="vg-field-label">{t('save.macroNotShown')}</div>}
          {mism && <div className="vg-tag">{os === 'win' ? t('map.osMismatch', { win: mism.win }) : t('map.osMismatchMac', { mac: mism.mac })}</div>}
          {s.unsure[id] && <div className="vg-tag">{t('ai.notSure')}</div>}
        </div>
      </div>

      <div className="vg-field">
        <label className="vg-field-label" htmlFor="vg-search">{t('map.search')}</label>
        <input id="vg-search" className="vg-input vg-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="⌘Z / Ctrl+Z / 取り消し" />
        {query.trim() !== '' && (
          <div className="vg-search-results">
            {results.length === 0 && <span className="vg-field-label">{t('map.searchNone')}</span>}
            {results.map((r, i) => {
              if (r.kind === 'shortcut') {
                const combo = parseShortcut(os === 'mac' ? r.entry.mac : r.entry.win)!
                const f = faceOf(comboToCode(combo, codec) ?? 0, ctx)
                return (
                  <button key={i} type="button" className="vg-search-hit" onClick={() => putCombo(combo)}>
                    <span>{t(`sc.${r.entry.id}`)}</span><strong>{f.big}</strong>
                  </button>
                )
              }
              const f = faceOf(comboToCode(r.combo, codec) ?? 0, ctx)
              return (
                <button key={i} type="button" className="vg-search-hit" onClick={() => putCombo(r.combo)}>
                  <span>{f.small || f.big}</span><strong>{f.big}</strong>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div className="vg-way vg-way--words">
        <h4>① {t('map.wayWords')}</h4>
        <p className="vg-way-hint">{t('map.wayWordsHint')}</p>
        <input className="vg-input vg-note-input" value={note} maxLength={200} onChange={(e) => session.setNote(slot, e.target.value)} placeholder={t('words.wantPlaceholder')} />
        <details className="vg-icon-details">
          <summary>{t('sheet.chooseIcon')}</summary>
          <IconPicker s={s} slot={slot} />
        </details>
      </div>

      <div className="vg-way vg-way--build">
        <h4>② {t('map.wayBuild')}</h4>
        <p className="vg-way-hint">{t('map.wayBuildHint', { mods: os === 'mac' ? '⌃ ⌥ ⇧ ⌘' : 'Ctrl・Alt・Shift・Win' })}</p>
        <div className="vg-mods">
          {modDefs.map(([bit, label]) => (
            <button key={bit} type="button" className="vg-mod-toggle" aria-pressed={!!(mods & bit)} onClick={() => setMods(mods ^ bit)}>{label}</button>
          ))}
        </div>
        <input className="vg-input vg-capture" readOnly value={built ? modSymbols(mods, os).join(os === 'mac' ? '' : '＋') + (os === 'mac' ? '' : mods ? '＋' : '') + (faceOf(codec.value(built) ?? 0, { ...ctx }).big) : ''} placeholder={t('map.pressKey')} onKeyDown={onCapture} />
        <button type="button" className="vg-button vg-button--primary vg-build-done" disabled={!built} onClick={() => built && putCombo({ mods, name: built })}>{t('map.done')}</button>
      </div>

      <div className="vg-way vg-way--layers">
        <h4>{t('map.layerKeys')}</h4>
        <div className="vg-phrases">
          {(['TO', 'MO', 'TG', 'FN', 'DIAL'] as const).map((p) => (
            <button key={p} type="button" className="vg-phrase" aria-pressed={phrase === p} onClick={() => setPhrase(p)}>
              {t(`phrase.${p}`)}{p === 'TO' && <small>{t('phrase.recommend')}</small>}
            </button>
          ))}
          <button type="button" className="vg-phrase" aria-pressed={phrase === 'LT'} onClick={() => setPhrase('LT')}>{t('phrase.LT')}</button>
        </div>
        {phrase && phrase !== 'DIAL' && phrase !== 'FN' && (
          <div className="vg-field">
            <label className="vg-field-label" htmlFor="vg-target">{t('map.goTo')}</label>
            <select id="vg-target" className="vg-select" value={target} onChange={(e) => setTarget(+e.target.value)}>
              {layers.filter((l) => phrase !== 'LT' || l <= 15).map((l) => <option key={l} value={l}>{l}：{layerLabel(ctx, l)}</option>)}
            </select>
            <button type="button" className="vg-button vg-button--primary" onClick={applyPhrase}>{t('map.done')}</button>
          </div>
        )}
        {phrase === 'FN' && (
          <div className="vg-field">
            <p className="vg-way-hint">{t('map.tri')}</p>
            {work.layers >= 4 ? (
              <div className="vg-toolbar">
                <button type="button" className="vg-button" onClick={() => putName('FN_MO13')}>Fn1</button>
                <button type="button" className="vg-button" onClick={() => putName('FN_MO23')}>Fn2</button>
              </div>
            ) : null}
          </div>
        )}
        {phrase === 'DIAL' && <p className="vg-way-hint">{t('map.dialPushRotate')}</p>}
        {askReturn !== null && (
          <div className="vg-notice vg-return-ask">
            <p>{t('map.returnKeyAsk')}</p>
            <button type="button" className="vg-button" onClick={() => {
              const back: KeySlot = { ...slot, layer: askReturn }
              const c = codec.deserialize(`TO(${s.layer})`)
              if (c !== null) session.setKey(back, c)
              setAskReturn(null)
            }}>{t('map.returnKeyPlace', { n: s.layer })}</button>
          </div>
        )}
      </div>

      <div className="vg-way vg-way--pick">
        <h4>③ {t('map.wayPick')}</h4>
        <p className="vg-way-hint">{t('map.wayPickHint')}</p>
        <div className="vg-picker-tabs" role="tablist">
          {PICK_TABS.map((c) => (
            <button key={c} type="button" role="tab" className="vg-picker-tab" aria-selected={tab === c} onClick={() => setTab(c)}>{t(`cat.${c}`)}</button>
          ))}
        </div>
        <div className="vg-picker-grid">
          {pickItems.map((it) => {
            const c = comboToCode(it.combo, codec)
            if (c === null) return null
            const f = faceOf(c, ctx)
            return (
              <button key={it.key} type="button" className="vg-pick" onClick={() => put(c)} title={it.label || f.small || f.big}>
                <span className="vg-key-big">{f.big || '　'}</span>
                <span className="vg-key-small">{it.label || f.small}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
