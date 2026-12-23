// SPDX-License-Identifier: GPL-2.0-or-later
// ふたつの道：「ふつうにマッピング」と「ことばでマッピング」。カードは同じ大きさ。
import { useRef } from 'react'
import { t, useLang } from '../../i18n'
import { session, useSession } from '../session'
import { DeviceBar, Mascot } from '../components/Chrome'
import { Icon } from '../components/Icon'
import { readFileText } from '../download'
import { VIL_MAX_LENGTH } from '../../core/vil'

function ChoiceText({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  return (
    <>
      <Icon name={icon} className="vg-choice-icon" />
      <span className="vg-choice-text"><strong>{title}</strong><small>{desc}</small></span>
    </>
  )
}

export function LoadVilButton({ className = 'vg-button', label = 'save.load', desc }: { className?: string; label?: string; desc?: string }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className={`${className} vg-load-button`} onClick={() => ref.current?.click()}>
        {desc ? <ChoiceText icon="Upload" title={t(label)} desc={t(desc)} /> : <><Icon name="Upload" /> {t(label)}</>}
      </button>
      <input
        ref={ref}
        type="file"
        accept=".vil,application/json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          try {
            session.loadVilText(await readFileText(f, VIL_MAX_LENGTH))
          } catch {
            session.toast('load.tooBig', 'error')
          }
        }}
      />
    </>
  )
}

/** はじめてつないだとき。ファイルのない人（ほとんどの人）が迷わないよう「このまま始める」を先に、大きく出す */
export function FirstPrompt() {
  useLang()
  return (
    <div className="vg-dialog-backdrop" role="dialog" aria-modal="true" aria-labelledby="vg-first-title" onKeyDown={(e) => { if (e.key === 'Escape') session.dismissFirst() }}>
      <div className="vg-dialog vg-first">
        <h2 id="vg-first-title">{t('first.title')}</h2>
        <p>{t('first.body')}</p>
        <div className="vg-choices">
          <button type="button" className="vg-choice vg-choice--primary vg-first-start" autoFocus onClick={() => session.dismissFirst()}>
            <ChoiceText icon="Keyboard" title={t('first.start')} desc={t('first.startDesc')} />
          </button>
          <LoadVilButton className="vg-choice" label="first.load" desc="first.loadDesc" />
        </div>
        <p className="vg-mode-desc">{t('first.note')}</p>
      </div>
    </div>
  )
}

export function Paths() {
  useLang()
  const s = useSession()
  return (
    <section className="vg-paths-screen">
      <DeviceBar step={2} />
      <h1 className="vg-page-title">{t('paths.title')}</h1>
      <div className="vg-paths">
        <button type="button" className="vg-path-card vg-path-card--normal" onClick={() => session.go('map')}>
          <img src={`${import.meta.env.BASE_URL}pad.svg`} alt="" className="vg-path-icon" />
          <h2 className="vg-path-card-title">{t('paths.normal')}</h2>
          <p className="vg-path-card-desc">{t('paths.normalDesc')}</p>
        </button>
        <button type="button" className="vg-path-card vg-path-card--words" onClick={() => session.go('words')}>
          <img src={`${import.meta.env.BASE_URL}words.svg`} alt="" className="vg-path-icon" />
          <h2 className="vg-path-card-title">{t('paths.words')}</h2>
          <p className="vg-path-card-desc">{t('paths.wordsDesc')}</p>
        </button>
      </div>
      <p className="vg-notice vg-notice--info vg-ai-note">{t('paths.aiNote')}</p>
      <div className="vg-paths-more">
        <button type="button" className="vg-button" onClick={() => session.go('sheet')}><Icon name="Printer" /> {t('paths.sheet')}</button>
        <button type="button" className="vg-button" onClick={() => session.go('guide')}><Icon name="Info" /> {t('paths.guideLink')}</button>
      </div>
      {s.firstPrompt && <FirstPrompt />}
      <Mascot />
    </section>
  )
}
