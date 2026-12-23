// SPDX-License-Identifier: GPL-2.0-or-later
// トップ：大きなボタンがひとつだけ。言語ボタンはヘッダーにまとめる。
import { t, useLang } from '../../i18n'
import { hasWebHid } from '../../transport/webhid'
import { session, useSession } from '../session'
import { Mascot } from '../components/Chrome'

export function Top() {
  useLang()
  const s = useSession()
  const hid = hasWebHid()
  const secure = typeof window === 'undefined' || window.isSecureContext
  const busy = s.busy === 'connecting' || s.busy === 'reading'
  return (
    <section className="vg-top">
      <div className="vg-wordmark" aria-hidden="true">{t('app.name')}</div>
      <h1 className="vg-top-title">{t('top.title')}</h1>
      <p className="vg-top-lead">{t('top.lead')}</p>
      <div className="vg-top-start">
        <button type="button" className="vg-start-button" onClick={() => session.connect()} disabled={busy || !hid}>
          {busy ? t(s.busy === 'reading' ? 'connect.reading' : 'connect.choosing') : t('top.start')}
        </button>
        <span className="vg-top-hint">{t('top.startHint')}</span>
      </div>
      {!hid && <p className="vg-notice vg-no-hid">{secure ? t('top.noHid') : t('top.secure')}</p>}
      <button type="button" className="vg-link-button vg-demo-link" onClick={() => session.startDemo()} disabled={busy}>
        {t('top.demo')}
      </button>
      <p className="vg-notice vg-notice--info">{t('top.localOnly')}</p>
      <Mascot />
    </section>
  )
}
