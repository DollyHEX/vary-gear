// SPDX-License-Identifier: GPL-2.0-or-later
// ふたつの道：「ふつうにマッピング」と「ことばでマッピング」。カードは同じ大きさ。
import { useRef } from 'react'
import { t, useLang } from '../../i18n'
import { session, useSession } from '../session'
import { DeviceBar, Mascot } from '../components/Chrome'
import { Icon } from '../components/Icon'
import { readFileText } from '../download'
import { VIL_MAX_LENGTH } from '../../core/vil'

export function LoadVilButton({ className = 'vg-button', label = 'save.load' }: { className?: string; label?: string }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className={`${className} vg-load-button`} onClick={() => ref.current?.click()}>
        <Icon name="Upload" /> {t(label)}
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

export function FirstPrompt() {
  useLang()
  return (
    <div className="vg-dialog-backdrop" role="dialog" aria-modal="true" aria-labelledby="vg-first-title">
      <div className="vg-dialog vg-first">
        <h2 id="vg-first-title">{t('first.title')}</h2>
        <p>{t('first.body')}</p>
        <h3>{t('first.important')}</h3>
        <ol className="vg-important">
          <li>{t('first.p1')}</li>
          <li>{t('first.p2')}</li>
          <li>{t('first.p3')}</li>
        </ol>
        <div className="vg-dialog-actions">
          <button type="button" className="vg-button" onClick={() => session.dismissFirst()}>{t('first.skip')}</button>
          <LoadVilButton className="vg-button vg-button--primary" label="first.load" />
        </div>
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
          <Icon name="Keyboard" className="vg-path-icon" />
          <h2 className="vg-path-card-title">{t('paths.normal')}</h2>
          <p className="vg-path-card-desc">{t('paths.normalDesc')}</p>
        </button>
        <button type="button" className="vg-path-card vg-path-card--words" onClick={() => session.go('words')}>
          <Icon name="MessageCircle" className="vg-path-icon" />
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
