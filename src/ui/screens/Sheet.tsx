// SPDX-License-Identifier: GPL-2.0-or-later
// チートシート：レイヤーごとに1枚。メモ（大きく）＋やさしい名前（小さく）＋アイコン。
// 印刷は window.print()（A4 よこ・1レイヤー1枚・ボタンなし）。マクロは「マクロ①」とメモだけ。
import { Fragment, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { t, useLang } from '../../i18n'
import { session, useSession, type SessionState } from '../session'
import { DeviceBar } from '../components/Chrome'
import { Icon } from '../components/Icon'
import { boxesFor, boardSize, type Box } from '../components/KeyboardView'
import { ICON_CATEGORIES, SUGGEST, isIconName } from '../icons/catalog'
import { faceOf, layerLabel, type Face, type FaceCtx } from '../keyface'
import { getSlot, isLayerEmpty, slotId, type KeySlot } from '../../core/keymap'
import { meaningOf, type Os } from '../../core/keycodes/friendly'
import { shortcutFor } from '../../core/keycodes/shortcut'
import { sanitizeExtra, type VaryGearExtra } from '../../core/vil'
import { downloadText, readFileText } from '../download'
import { fileStamp, safeFileName } from '../../core/checkpoint'
import { sameUid } from '../../core/uid'

export const MEMO_FORMAT = 'vary-gear-memo'

/** キーの字を折ってよい場所で分ける：ひらがなのあとに、カタカナか漢字が来る所（「上へ｜スクロール」「アプリを｜終わる」）。
 *  ブラウザのことばの切れ目さがしが外れたときに、1文字だけ次の行に落ちるのをふせぐ。字そのものは変えない。
 *  分けるのは、前のひらがなが助詞（を・に・へ…）か、ひらがなが2つ続いたあとだけ。
 *  「取り消し」「貼り付け」「消しゴム」のような、送りがな1字のあとでは分けない。
 *  「お」「ご」のあと（お知らせ・ご飯）と、のこりが1字だけになる所（次の曲）でも分けない */
const HIRA = /[ぁ-ゖ]/
const KATA_KANJI = /[ァ-ヺ一-龠々]/
const PARTICLE = 'をにへがはのでとも'
export function memoParts(text: string): string[] {
  const parts: string[] = []
  let from = 0
  for (let i = 1; i < text.length - 1; i++) {
    const prev = text[i - 1]
    if (!HIRA.test(prev) || !KATA_KANJI.test(text[i])) continue
    if (prev === 'お' || prev === 'ご') continue
    if (!PARTICLE.includes(prev) && !(i >= 2 && HIRA.test(text[i - 2]))) continue
    parts.push(text.slice(from, i))
    from = i
  }
  parts.push(text.slice(from))
  return parts
}

/** 分けた所に、折ってよい印（wbr）をはさむ。読み上げ・コピーの字は変わらない */
function Memo({ text }: { text: string }): ReactNode {
  const parts = memoParts(text)
  if (parts.length < 2) return text
  return parts.map((p, i) => <Fragment key={i}>{i > 0 && <wbr />}{p}</Fragment>)
}

function ctxFor(s: SessionState, layer: number): FaceCtx {
  const os: Os = s.extra.layer_os?.[layer] === 'win' ? 'win' : 'mac'
  return { codec: s.codec!, os, layout: s.hostLayout, layerNames: s.extra.layer_names ?? [], def: s.work!.def }
}

/** 「⌘C」→「⌘＋C」（Windows はもともと「Ctrl＋C」） */
export function plusCombo(big: string): string {
  return big.replace(/([⌃⌥⇧⌘])(?=.)/g, '$1＋')
}

/** シートの1キーぶんの中身 */
export interface SheetKeyText {
  memo: string
  sub: string
  /** LT：「たたく：スペース」「ながおし：レイヤー1」 */
  tap?: string
  hold?: string
  tapText?: string
  holdText?: string
  faint?: boolean
}

export function sheetKeyText(f: Face, memo: string | undefined): SheetKeyText {
  const m = memo?.trim() ?? ''
  if (f.kind === 'macro') return { memo: m || f.big, sub: m ? f.big : '' }
  if (f.tap && f.hold) {
    const tap = f.tap.small || f.tap.big
    return { memo: m, sub: '', tap: t('sheet.tapLine', { x: tap }), hold: t('sheet.holdLine', { x: f.hold.big }), tapText: tap, holdText: f.hold.big }
  }
  if (f.kind === 'none' || f.kind === 'trns') return { memo: m, sub: m ? '' : f.big, faint: !m }
  if (f.kind === 'layer') return { memo: m || f.big, sub: f.small }
  const combo = f.kind === 'basic' ? plusCombo(f.big) : f.big
  const friendly = f.small || combo
  if (m) return { memo: m, sub: friendly === m ? combo : f.small ? `${f.small}（${combo}）` : combo }
  return { memo: friendly, sub: f.small ? combo : '' }
}

function SheetBoard({ s, layer, selected, onPick }: { s: SessionState; layer: number; selected: string | null; onPick?: (slot: KeySlot) => void }) {
  const work = s.work!
  const ctx = ctxFor(s, layer)
  const boxes = boxesFor(work.def, layer, work.layoutOptions)
  const size = boardSize(boxes)
  const pct = (v: number, of: number) => `${(v / of) * 100}%`
  const style = (b: Box): CSSProperties => ({
    left: `calc(${pct(b.kle.x, size.w)} + 3px)`,
    top: `calc(${pct(b.kle.y, size.h)} + 3px)`,
    width: `calc(${pct(b.kle.w, size.w)} - 6px)`,
    height: `calc(${pct(b.kle.h, size.h)} - 6px)`,
    transform: b.kle.r ? `rotate(${b.kle.r}deg)` : undefined,
  })
  return (
    <div className="vg-sheet-board" style={{ aspectRatio: `${size.w} / ${size.h}`, '--vg-sheet-cols': size.w } as CSSProperties}>
      {boxes.map((b) => {
        const id = slotId(b.slot)
        const f = faceOf(getSlot(work, b.slot), ctx)
        const k = sheetKeyText(f, s.extra.notes?.[id])
        const icon = s.extra.icons?.[id]
        const iconH = s.extra.icons?.[`${id}:h`]
        const cls = ['vg-sheet-key', b.slot.kind === 'encoder' ? 'vg-sheet-key--encoder' : '', k.tap ? 'vg-sheet-key--lt' : '', f.kind === 'layer' ? 'vg-sheet-key--layer' : '', id === selected ? 'vg-sheet-key--selected' : '', k.faint ? 'vg-sheet-key--faint' : '']
        return (
          <div key={id} className={cls.filter(Boolean).join(' ')} style={style(b)} data-slot={id}
            role={onPick ? 'button' : undefined} tabIndex={onPick ? 0 : undefined}
            onClick={() => onPick?.(b.slot)} onKeyDown={(e) => { if (onPick && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onPick(b.slot) } }}>
            {b.slot.kind === 'encoder' && <span className="vg-sheet-key-dir">{b.slot.dir === 0 ? '↺' : '↻'}</span>}
            {f.kind === 'layer' && f.layer !== undefined && (
              <span className="vg-sheet-key-badge"><Icon name="Layers" className="vg-sheet-key-badge-icon" />L{f.layer}</span>
            )}
            {k.tap ? (
              <>
                <div className="vg-sheet-key-tap">
                  <span className="vg-sheet-key-sub">{icon && isIconName(icon) ? <Icon name={icon} className="vg-sheet-key-icon vg-sheet-key-icon--small" /> : null}{t('map.tap')}</span>
                  <span className="vg-sheet-key-memo"><Memo text={k.memo || k.tapText || ''} /></span>
                </div>
                <div className="vg-sheet-key-hold">
                  <span className="vg-sheet-key-sub">{iconH && isIconName(iconH) ? <Icon name={iconH} className="vg-sheet-key-icon vg-sheet-key-icon--small" /> : <Icon name="Lock" className="vg-sheet-key-icon vg-sheet-key-icon--small" />}{t('map.hold')}</span>
                  <span className="vg-sheet-key-hold-text">{k.holdText}</span>
                </div>
              </>
            ) : (
              <>
                {icon && isIconName(icon) && <Icon name={icon} className="vg-sheet-key-icon" />}
                {k.memo && <span className="vg-sheet-key-memo"><Memo text={k.memo} /></span>}
                {k.sub && <span className="vg-sheet-key-sub"><Memo text={k.sub} /></span>}
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** ことば表：このレイヤーにあるレイヤーキーの説明 */
function WordsTable({ s, layer }: { s: SessionState; layer: number }) {
  const work = s.work!
  const ctx = ctxFor(s, layer)
  const seen = new Map<string, { title: string; desc: string }>()
  for (const b of boxesFor(work.def, layer, work.layoutOptions)) {
    const f = faceOf(getSlot(work, b.slot), ctx)
    const action = f.kind === 'layer-tap' ? 'LT' : f.kind === 'layer' ? f.layerAction : null
    if (!action) continue
    const title = f.kind === 'layer-tap' ? `${f.tap?.big ?? ''} / ${f.hold?.big ?? ''}` : `${f.big}`
    const key = `${action}:${title}`
    const phrase = action === 'PDF' ? t('sheetWords.PDFName') : t(`phrase.${action}`)
    if (!seen.has(key)) seen.set(key, { title: `${title}（${phrase}）`, desc: t(`sheetWords.${action}`) })
  }
  if (seen.size === 0) return null
  return (
    <aside className="vg-sheet-words">
      <h4>{t('sheet.wordsTable')}</h4>
      <dl>
        {[...seen.values()].map((w) => (
          <div key={w.title}><dt>{w.title}</dt><dd>{w.desc}</dd></div>
        ))}
      </dl>
    </aside>
  )
}

function hasReturnKey(s: SessionState, layer: number): boolean {
  const work = s.work!
  const ctx = ctxFor(s, layer)
  for (const b of boxesFor(work.def, layer, work.layoutOptions)) {
    const m = meaningOf(getSlot(work, b.slot), ctx.codec)
    if (m.kind === 'layer' && m.layer !== layer) return true
    if (m.kind === 'layer-tap' && m.layer !== layer) return true
  }
  return false
}
function reachedByTo(s: SessionState, layer: number): boolean {
  const work = s.work!
  for (let l = 0; l < work.layers; l++) {
    if (l === layer) continue
    for (const b of boxesFor(work.def, l, work.layoutOptions)) {
      const m = meaningOf(getSlot(work, b.slot), s.codec!)
      if (m.kind === 'layer' && m.action === 'TO' && m.layer === layer) return true
    }
  }
  return false
}

/** アイコンをえらぶ（マッピング画面とチートシートの両方で使う） */
export function IconPicker({ s, slot }: { s: SessionState; slot: KeySlot }) {
  const [cat, setCat] = useState<string>('edit')
  const work = s.work!
  const ctx = ctxFor(s, slot.layer)
  const id = slotId(slot)
  const f = faceOf(getSlot(work, slot), ctx)
  const meaning = meaningOf(getSlot(work, slot), s.codec!)
  const sc = meaning.kind === 'basic' ? shortcutFor({ mods: meaning.mods, name: meaning.name }, ctx.os) : null
  const suggest = sc ? SUGGEST[sc.id] : f.kind === 'layer' || f.kind === 'layer-tap' ? 'Layers' : undefined
  const isLt = !!(f.tap && f.hold)
  const grid = (targetId: string, label: string) => {
    const cur = s.extra.icons?.[targetId]
    return (
      <div className="vg-field">
        <span className="vg-field-label">{label}</span>
        <div className="vg-icon-grid" role="group" aria-label={label}>
          <button type="button" className="vg-icon-choice" aria-pressed={!cur} onClick={() => session.setIcon(targetId, null)} title={t('sheet.iconNone')}>—</button>
          {Object.keys(ICON_CATEGORIES[cat]).map((name) => (
            <button key={name} type="button" className="vg-icon-choice" aria-pressed={cur === name} title={name} onClick={() => session.setIcon(targetId, name)}>
              <Icon name={name} />
            </button>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div className="vg-icon-picker">
      {suggest && (
        <button type="button" className="vg-button vg-button--small vg-icon-suggest" onClick={() => session.setIcon(id, suggest)}>
          {t('sheet.iconSuggest')}：<Icon name={suggest} />
        </button>
      )}
      <div className="vg-picker-tabs" role="tablist">
        {Object.keys(ICON_CATEGORIES).map((c) => (
          <button key={c} type="button" role="tab" className="vg-picker-tab" aria-selected={cat === c} onClick={() => setCat(c)}>{t(`icons.cat.${c}`)}</button>
        ))}
      </div>
      {grid(id, isLt ? t('sheet.iconTap') : t('sheet.icon'))}
      {isLt && grid(`${id}:h`, t('sheet.iconHold'))}
    </div>
  )
}

function MemoEditor({ s, slot }: { s: SessionState; slot: KeySlot }) {
  const ctx = ctxFor(s, slot.layer)
  const id = slotId(slot)
  const f = faceOf(getSlot(s.work!, slot), ctx)
  return (
    <div className="vg-panel vg-memo-editor">
      <h3>{t('sheet.memoTitle')}：{f.tap ? f.tap.big : f.big || t('map.empty')} {f.small && <small>（{f.small}）</small>}</h3>
      <input className="vg-input vg-memo-input" maxLength={200} value={s.extra.notes?.[id] ?? ''} placeholder={t('sheet.memoPlaceholder')} onChange={(e) => session.setNote(slot, e.target.value)} />
      <p className="vg-mode-desc">{t('sheet.memoHint')}</p>
      <IconPicker s={s} slot={slot} />
    </div>
  )
}

export function Sheet() {
  useLang()
  const s = useSession()
  const work = s.work
  const fileRef = useRef<HTMLInputElement>(null)
  const defaultLayers = useMemo(() => {
    if (!work) return [] as number[]
    const out: number[] = []
    for (let l = 0; l < work.layers; l++) if (!isLayerEmpty(work, l) || s.extra.layer_names?.[l]?.trim()) out.push(l)
    return out
  }, [work?.layers])
  const [chosen, setChosen] = useState<number[] | null>(null)
  const [date, setDate] = useState(() => new Date().toLocaleDateString('sv-SE'))
  const [picked, setPicked] = useState<KeySlot | null>(null)
  if (!work || !s.codec) return null
  const layers = chosen ?? defaultLayers
  const title = s.extra.nickname?.trim() || work.def.name

  const exportMemo = () => {
    const data = {
      format: MEMO_FORMAT, version: 1, device_id: work.uid, device: work.def.name,
      nickname: s.extra.nickname ?? '', layer_names: s.extra.layer_names ?? [], notes: s.extra.notes ?? {}, icons: s.extra.icons ?? {},
    }
    const name = `${safeFileName(title)}_memo_${fileStamp()}.json`
    downloadText(name, JSON.stringify(data, null, 2))
    session.toast('sheet.exported', 'ok', { file: name })
  }
  const importMemo = async (file: File) => {
    try {
      const raw = JSON.parse(await readFileText(file, 512 * 1024)) as Record<string, unknown>
      if (raw.format !== MEMO_FORMAT || typeof raw.device_id !== 'string') { session.toast('load.notJson', 'error'); return }
      if (!sameUid(raw.device_id, work.uid)) { session.toast('sheet.importOther', 'warn'); return }
      session.importMemo(sanitizeExtra(raw as VaryGearExtra))
      session.toast('sheet.imported', 'ok')
    } catch {
      session.toast('load.notJson', 'error')
    }
  }

  return (
    <section className="vg-sheet-screen">
      <div className="vg-no-print"><DeviceBar step={3} /></div>
      <h1 className="vg-page-title">{t('sheet.title')}</h1>
      <div className="vg-sheet-controls">
        <div className="vg-panel">
          <p className="vg-mode-desc">{t('sheet.lead')}</p>
          <div className="vg-field">
            <span className="vg-field-label">{t('sheet.layers')}</span>
            <div className="vg-toolbar vg-sheet-layer-pick">
              {Array.from({ length: work.layers }, (_, l) => (
                <label key={l} className="vg-tag">
                  <input type="checkbox" checked={layers.includes(l)} onChange={(e) => setChosen(e.target.checked ? [...layers, l].sort((a, b) => a - b) : layers.filter((x) => x !== l))} />
                  {' '}{l}：{layerLabel({ layerNames: s.extra.layer_names ?? [] }, l)}
                </label>
              ))}
            </div>
            <span className="vg-mode-desc">{t('sheet.emptyExcluded')}</span>
          </div>
          <div className="vg-field">
            <label className="vg-field-label" htmlFor="vg-nickname">{t('sheet.nickname')}</label>
            <input id="vg-nickname" className="vg-input" maxLength={60} value={s.extra.nickname ?? ''} placeholder={work.def.name} onChange={(e) => session.setNickname(e.target.value)} />
            <label className="vg-field-label" htmlFor="vg-sheet-date">{t('sheet.date')}</label>
            <input id="vg-sheet-date" className="vg-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="vg-toolbar">
            <button type="button" className="vg-button vg-button--primary vg-print" disabled={layers.length === 0} onClick={() => window.print()}>
              <Icon name="Printer" /> {t('sheet.print')}
            </button>
            <button type="button" className="vg-button vg-button--small" onClick={exportMemo}>{t('sheet.export')}</button>
            <button type="button" className="vg-button vg-button--small" onClick={() => fileRef.current?.click()}>{t('sheet.import')}</button>
            <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importMemo(f) }} />
          </div>
          <p className="vg-print-hint vg-no-print">{t('sheet.printHint')}</p>
          {layers.length === 0 && <p className="vg-notice">{t('sheet.noLayer')}</p>}
        </div>
        {picked ? <MemoEditor s={s} slot={picked} /> : <div className="vg-panel"><p>{t('sheet.editHint')}</p></div>}
      </div>
      <div className="vg-sheet-pages">
        {layers.map((l) => (
          <article key={l} className="vg-sheet" aria-label={`${t('map.layer')} ${l}`}>
            <header className="vg-sheet-header">
              <h2 className="vg-sheet-title">
                <span className="vg-sheet-title-part"><Icon name="Keyboard" className="vg-sheet-head-icon" />{title}</span>
                <span className="vg-sheet-title-sep" aria-hidden="true" />
                <span className="vg-sheet-title-part"><Icon name="Layers" className="vg-sheet-head-icon" />{layerLabel({ layerNames: s.extra.layer_names ?? [] }, l)}</span>
              </h2>
              <span className="vg-sheet-meta"><Icon name="Calendar" className="vg-sheet-head-icon" />{date}・{s.extra.layer_os?.[l] === 'win' ? t('map.osWin') : t('map.osMac')}</span>
            </header>
            {reachedByTo(s, l) && !hasReturnKey(s, l) && <p className="vg-notice vg-no-print vg-return-warn">{t('sheet.returnAsk')}</p>}
            <div className="vg-sheet-body">
              <div className="vg-sheet-scroll">
                <SheetBoard s={s} layer={l} selected={picked && picked.layer === l ? slotId(picked) : null} onPick={(slot) => setPicked(slot)} />
              </div>
              <div className="vg-sheet-side">
                <div className="vg-sheet-layer-tab"><span>{t('map.layer')}</span><strong>{l}</strong></div>
                <WordsTable s={s} layer={l} />
              </div>
            </div>
            <div className="vg-mascot vg-sheet-mascot" aria-hidden="true" />
            <footer className="vg-sheet-footer">{t('sheet.footer')}</footer>
          </article>
        ))}
      </div>
    </section>
  )
}
