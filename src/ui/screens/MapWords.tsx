// SPDX-License-Identifier: GPL-2.0-or-later
// ことばでマッピング：やりたいことを書く → AI に渡すファイル → 答えを読みこむ
import { useMemo, useRef, useState } from 'react'
import { t, useLang } from '../../i18n'
import { session, useSession } from '../session'
import { DeviceBar, Mascot } from '../components/Chrome'
import { Icon } from '../components/Icon'
import { LayerTabs, LockGuide, MapBoard, SaveBar, useFaceCtx, ModeSwitch } from './MapNormal'
import { boxesFor, boardSize } from '../components/KeyboardView'
import { buildAiFileText, resendText, ANSWER_MAX_LENGTH, type AnswerProblem } from '../../core/ai-file'
import { addressOf, buildAddresses } from '../../core/address'
import { getSlot, slotId } from '../../core/keymap'
import { uidShort } from '../../core/uid'
import { faceOf } from '../keyface'
import { copyText, downloadBlob, downloadText, readFileText } from '../download'
import { fileStamp, safeFileName } from '../../core/checkpoint'

export function problemText(p: AnswerProblem): string {
  return t(`ai.${p.code}`, p as unknown as Record<string, string>)
}

function aiLetter() {
  return { head: t('ai.letterHead'), body: t('ai.letterBody', { device: session.get().work?.def.name ?? '' }), rules: t('ai.letterRules'), answerTitle: t('ai.letterAnswer') }
}

export function MapWords() {
  useLang()
  const s = useSession()
  const ctx = useFaceCtx(s.layer)
  const fileRef = useRef<HTMLInputElement>(null)
  const [paste, setPaste] = useState('')
  const [expected, setExpected] = useState('')
  const [actual, setActual] = useState('')
  const work = s.work
  const addr = useMemo(() => (work ? buildAddresses(work.def) : null), [work?.def])
  if (!work || !ctx || !addr || !s.codec) return null

  const os = ctx.os
  const sel = s.selected ? { ...s.selected, layer: s.layer } : null
  const wantsCount = Object.keys(s.extra.notes ?? {}).length
  const ans = s.lastAnswer
  const base = safeFileName(s.extra.nickname || work.def.name)

  const aiText = () => buildAiFileText({ state: work, codec: s.codec!, extra: s.extra, layout: s.hostLayout }, aiLetter())

  const read = (text: string) => {
    if (text.length > ANSWER_MAX_LENGTH) { session.toast('ai.errTooBig', 'error'); return }
    session.applyAnswer(text)
  }

  const shot = async () => {
    const boxes = boxesFor(work.def, s.layer, work.layoutOptions)
    const size = boardSize(boxes)
    const unit = 96, pad = 24
    const c = document.createElement('canvas')
    c.width = size.w * unit + pad * 2
    c.height = size.h * unit + pad * 2 + 40
    const g = c.getContext('2d')!
    const css = getComputedStyle(document.documentElement)
    const v = (n: string, d: string) => css.getPropertyValue(n).trim() || d
    g.fillStyle = v('--vg-sheet-key-bg', '#ffffff'); g.fillRect(0, 0, c.width, c.height)
    g.fillStyle = v('--vg-sheet-text', '#2b2238'); g.font = 'bold 18px system-ui, sans-serif'
    g.fillText(`${work.def.name} / ${t('map.layer')} ${s.layer}`, pad, 28)
    for (const b of boxes) {
      const k = b.kle
      const x = pad + k.x * unit + 3, y = 40 + pad + k.y * unit + 3, w = k.w * unit - 6, h = k.h * unit - 6
      g.strokeStyle = v('--vg-sheet-border', '#b9a8d8'); g.lineWidth = 2
      g.beginPath(); g.roundRect(x, y, w, h, b.slot.kind === 'encoder' ? w / 2 : 10); g.stroke()
      g.fillStyle = v('--vg-sheet-sub', '#5d5370'); g.font = '12px system-ui, sans-serif'
      g.fillText(addressOf(addr, b.slot), x + 6, y + 16)
      const f = faceOf(getSlot(work, b.slot), ctx)
      g.fillStyle = v('--vg-sheet-text', '#2b2238'); g.font = 'bold 15px system-ui, sans-serif'
      g.textAlign = 'center'
      g.fillText((f.tap ? f.tap.big : f.big).slice(0, 10), x + w / 2, y + h / 2 + 6)
      g.font = '11px system-ui, sans-serif'
      g.fillText((f.small || '').slice(0, 14), x + w / 2, y + h / 2 + 24)
      g.textAlign = 'left'
    }
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, 'image/png'))
    if (blob) { downloadBlob(`${base}_layer${s.layer}_${fileStamp()}.png`, blob); session.toast('words.shotSaved', 'ok') }
  }

  const troubleText = () => [
    `# ${t('words.trouble')}`,
    `- ${work.def.name}（${uidShort(work.uid)}）`,
    `- ${t('map.layer')} ${s.layer}：${s.extra.layer_names?.[s.layer] ?? ''}（${os === 'mac' ? t('map.osMac') : t('map.osWin')}）`,
    `- ${t('words.app')}：${s.extra.apps?.[s.layer] ?? ''}`,
    sel ? `- ${t('map.address')}：${addressOf(addr, sel)}（${faceOf(getSlot(work, sel), ctx).big}）` : '',
    `- ${t('words.troubleExpected')}：${expected}`,
    `- ${t('words.troubleActual')}：${actual}`,
  ].filter(Boolean).join('\n')

  return (
    <section className="vg-words-screen">
      <DeviceBar step={3} />
      <h1 className="vg-page-title">{t('words.title')}</h1>
      <div className="vg-words">
        <div className="vg-map-left">
          <LayerTabs />
          <LockGuide activeOnly />
          <MapBoard addresses />
          {sel && (
            <div className="vg-panel vg-want-panel">
              <h3>{addressOf(addr, sel)}・{t('words.want')}</h3>
              <input className="vg-input vg-want-input" maxLength={200} value={s.extra.notes?.[slotId(sel)] ?? ''}
                placeholder={t('words.wantPlaceholder')} onChange={(e) => session.setNote(sel, e.target.value)} />
            </div>
          )}
          <ModeSwitch />
          <SaveBar />
        </div>
        <div className="vg-panel vg-words-panel">
          <div className="vg-field">
            <label className="vg-field-label" htmlFor="vg-app">{t('words.app')}（{t('map.layer')} {s.layer}）</label>
            <input id="vg-app" className="vg-input vg-app-input" maxLength={60} list="vg-app-list" value={s.extra.apps?.[s.layer] ?? ''}
              placeholder={t('words.appPlaceholder')} onChange={(e) => session.setApp(s.layer, e.target.value)} />
            <datalist id="vg-app-list">
              {['CLIP STUDIO PAINT', 'Procreate', 'Photoshop', 'Illustrator', 'CapCut', 'Premiere Pro', 'DaVinci Resolve', 'Final Cut Pro', 'Blender', 'Figma', 'Excel', 'VS Code'].map((a) => <option key={a} value={a} />)}
            </datalist>
          </div>
          <div className="vg-seg vg-os-switch">
            <button type="button" aria-pressed={os === 'mac'} onClick={() => session.setLayerOs(s.layer, 'mac')}>{t('map.osMac')}</button>
            <button type="button" aria-pressed={os === 'win'} onClick={() => session.setLayerOs(s.layer, 'win')}>{t('map.osWin')}</button>
          </div>
          <ol className="vg-words-steps">
            {['words.step1', 'words.step2', 'words.step3', 'words.step4'].map((k, i) => (
              <li key={k} className="vg-words-step"><span className="vg-words-step-num">{i + 1}</span>{t(k)}</li>
            ))}
          </ol>
          {wantsCount === 0 && <p className="vg-notice vg-no-wants">{t('words.noWants')}</p>}
          <button type="button" className="vg-button vg-button--primary vg-ai-download" disabled={wantsCount === 0}
            onClick={() => downloadText(`${base}_for-ai_${fileStamp()}.md`, aiText(), 'text/markdown')}>
            <Icon name="Download" /> {t('words.download')}
          </button>
          <button type="button" className="vg-button vg-ai-copy" disabled={wantsCount === 0}
            onClick={async () => { await copyText(aiText()); session.toast('words.copied', 'ok') }}>
            {t('words.copy')}
          </button>
          <p className="vg-mode-desc">{t('words.note')}</p>

          <button type="button" className="vg-button vg-button--primary vg-ai-read" onClick={() => fileRef.current?.click()}>
            <Icon name="Upload" /> {t('words.readAnswer')}
          </button>
          <input ref={fileRef} type="file" accept=".json,.txt,.md,application/json,text/plain" hidden onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try { read(await readFileText(f, ANSWER_MAX_LENGTH)) } catch { session.toast('ai.errTooBig', 'error') }
          }} />
          <textarea className="vg-textarea vg-ai-paste" value={paste} placeholder={t('words.pasteHere')} onChange={(e) => setPaste(e.target.value)} maxLength={ANSWER_MAX_LENGTH} />
          <button type="button" className="vg-button vg-ai-read-paste" disabled={!paste.trim()} onClick={() => read(paste)}>{t('words.readPasted')}</button>

          {ans && ans.problems.length > 0 && (
            <div className="vg-notice vg-notice--error vg-ai-problems">
              <strong>{t('ai.stopped')}</strong>
              <ul className="vg-problems">{ans.problems.map((p, i) => <li key={i}>{problemText(p)}</li>)}</ul>
              <button type="button" className="vg-button vg-button--small" onClick={async () => {
                await copyText(resendText(t('ai.resendHead'), ans.problems.map(problemText)))
                session.toast('words.copied', 'ok')
              }}>{t('ai.resend')}</button>
            </div>
          )}
          {ans && ans.problems.length === 0 && ans.suggestions.length > 0 && (
            <div className="vg-notice vg-notice--info vg-ai-suggestions">
              <strong>{t('ai.suggestions')}</strong>
              <ul>{ans.suggestions.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </div>
          )}

          <h3>{t('words.shot')}</h3>
          <button type="button" className="vg-button vg-shot" onClick={shot}><Icon name="Camera" /> {t('words.shot')}</button>

          <details className="vg-trouble">
            <summary>{t('words.trouble')}</summary>
            <div className="vg-field">
              <label className="vg-field-label">{t('words.troubleExpected')}</label>
              <input className="vg-input" value={expected} maxLength={200} onChange={(e) => setExpected(e.target.value)} />
              <label className="vg-field-label">{t('words.troubleActual')}</label>
              <input className="vg-input" value={actual} maxLength={200} onChange={(e) => setActual(e.target.value)} />
              <button type="button" className="vg-button vg-button--small" onClick={async () => { await copyText(troubleText()); session.toast('words.copied', 'ok') }}>{t('words.troubleCopy')}</button>
            </div>
          </details>
        </div>
      </div>
      <Mascot />
    </section>
  )
}
