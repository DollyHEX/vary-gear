// SPDX-License-Identifier: GPL-2.0-or-later
// 画面のまわりの部品：ヘッダー・フッター・ことばボタン・お知らせ・接続中の札・足あと・うさぎさんの箱
import { t, useLang, setLang, LANGS, type Lang } from '../../i18n'
import { session, useSession, type Screen } from '../session'
import { Icon, GithubMark } from './Icon'

export const APP_VERSION = '1.0.0'
export const APP_DATE = '2026-12-21'
export const REPO_URL = 'https://github.com/DollyHEX/vary-gear'

export function LangSwitch({ className = '' }: { className?: string }) {
  const lang = useLang()
  return (
    <div className={`vg-lang ${className}`} role="group" aria-label={t('nav.language')}>
      {LANGS.map((l: Lang) => (
        <button key={l} type="button" className="vg-lang-button" aria-pressed={lang === l} onClick={() => setLang(l)} lang={l}>
          {t(`lang.${l}`)}
        </button>
      ))}
    </div>
  )
}

export function Header() {
  useLang()
  const s = useSession()
  const nav: [Screen, string][] = [['guide', 'nav.guide'], ['terms', 'nav.terms'], ['privacy', 'nav.privacy']]
  return (
    <header className="vg-header">
      <button type="button" className="vg-logo" onClick={() => session.go(s.work ? 'paths' : 'top')} aria-label={t('nav.home')}>
        <span className="vg-logo-name">{t('app.name')}</span>
        <span className="vg-logo-by">{t('app.by')}</span>
      </button>
      <nav className="vg-nav">
        {nav.map(([to, key]) => (
          <button key={to} type="button" className="vg-nav-link" onClick={() => session.go(to)}>{t(key)}</button>
        ))}
      </nav>
      <div className="vg-header-tools">
        <LangSwitch />
        <button type="button" className="vg-icon-button vg-theme-toggle" onClick={() => session.setDark(!s.dark)} aria-label={s.dark ? t('nav.light') : t('nav.dark')} title={s.dark ? t('nav.light') : t('nav.dark')}>
          <Icon name={s.dark ? 'Sun' : 'Moon'} />
        </button>
        <a className="vg-icon-button vg-github" href={REPO_URL} target="_blank" rel="noopener noreferrer" aria-label={t('footer.github')} title={t('footer.github')}>
          <GithubMark />
        </a>
      </div>
    </header>
  )
}

export function Footer() {
  const lang = useLang()
  return (
    <footer className="vg-footer">
      <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="vg-footer-oss">
        <GithubMark /> {t('footer.oss')}
      </a>
      <span className="vg-footer-love">{t('footer.love')}</span>
      <span className="vg-footer-version">{t('footer.version', { version: APP_VERSION, date: APP_DATE })}</span>
      <span className="vg-footer-note">{t('footer.notOfficial')}</span>
      {lang !== 'ja' && <span className="vg-footer-review">{t('guide.draftReview')}</span>}
    </footer>
  )
}

export function Toasts() {
  useLang()
  const s = useSession()
  return (
    <div className="vg-toasts" role="status" aria-live="polite">
      {s.toasts.map((x) => (
        <div key={x.id} className={`vg-toast vg-toast--${x.kind}`}>
          <span>{t(x.key, x.vars)}</span>
          <span className="vg-toast-actions">
            {x.undo && s.lastWrite && (
              <button type="button" className="vg-button vg-button--small vg-undo-button" onClick={() => session.undoLast()} disabled={!!s.busy}>
                {t('save.undo')}
              </button>
            )}
            <button type="button" className="vg-link-button" onClick={() => session.dismiss(x.id)} aria-label={t('common.close')}>×</button>
          </span>
        </div>
      ))}
    </div>
  )
}

export function Mascot() {
  return <div className="vg-mascot" aria-hidden="true" />
}

export function DeviceBar({ step }: { step: 1 | 2 | 3 | 4 }) {
  useLang()
  const s = useSession()
  const steps = ['steps.connect', 'steps.choose', 'steps.map', 'steps.save']
  return (
    <div className="vg-bar">
      <div className="vg-device-pill">
        <Icon name="Keyboard" />
        <span className="vg-device-name">{s.deviceName}</span>
        <span className="vg-device-status">{s.source === 'mock' ? t('connect.demoBadge') : t('connect.connected')}</span>
        <button type="button" className="vg-button vg-button--small vg-disconnect" onClick={() => session.disconnect()}>
          {t('connect.disconnect')}
        </button>
      </div>
      <ol className="vg-steps">
        {steps.map((k, i) => (
          <li key={k} className={`vg-step ${i + 1 < step ? 'vg-step--done' : ''} ${i + 1 === step ? 'vg-step--current' : ''}`}>
            {i + 1 < step ? '✓ ' : `${i + 1} `}{t(k)}
          </li>
        ))}
      </ol>
    </div>
  )
}
