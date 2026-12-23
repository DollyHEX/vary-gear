// SPDX-License-Identifier: GPL-2.0-or-later
// 使い方ガイド・利用規約・プライバシーポリシー（ぜんぶ同梱の文。外から読まない）
import { Mascot } from '../components/Chrome'
import { useState } from 'react'
import { t, useLang, type Lang } from '../../i18n'
import { Markdown } from '../markdown'
import { session } from '../session'

const GUIDE = import.meta.glob('../../content/guide/*/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const LEGAL = import.meta.glob('../../content/legal/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export const CHAPTERS = ['01', '02', '03', '04', '05'] as const
const READY = new Set(['01', '02', '03', '04'])

function guideText(lang: Lang, ch: string): string | null {
  return GUIDE[`../../content/guide/${lang}/${ch}.md`] ?? GUIDE[`../../content/guide/ja/${ch}.md`] ?? null
}
function titleOf(md: string | null, fallback: string) {
  const m = md ? /^#\s+(.*)$/m.exec(md) : null
  return m ? m[1].replace(/（.*?）|\(.*?\)/g, '').trim() : fallback
}

export function Guide() {
  const lang = useLang()
  const [ch, setCh] = useState<string>('01')
  const text = READY.has(ch) ? guideText(lang, ch) : null
  return (
    <section className="vg-doc vg-guide">
      <nav className="vg-toc" aria-label={t('guide.toc')}>
        {CHAPTERS.map((c) => {
          const md = READY.has(c) ? guideText(lang, c) : null
          return (
            <button key={c} type="button" className="vg-picker-tab" aria-selected={ch === c} onClick={() => setCh(c)}>
              {c === '05' ? t('guide.bluetooth') : titleOf(md, c)}
            </button>
          )
        })}
      </nav>
      {text ? <Markdown src={text} /> : (
        <>
          <h1>{t('guide.bluetooth')}</h1>
          <p className="vg-draft-banner">{t('guide.preparing')}</p>
        </>
      )}
      <p><button type="button" className="vg-link-button" onClick={() => session.go(session.get().work ? 'paths' : 'top')}>{t('common.back')}</button></p>
      <Mascot />
    </section>
  )
}

export function Legal({ kind }: { kind: 'terms' | 'privacy' }) {
  const lang = useLang()
  const text = LEGAL[`../../content/legal/${kind}.${lang}.md`] ?? LEGAL[`../../content/legal/${kind}.ja.md`] ?? ''
  return (
    <section className="vg-doc vg-legal">
      <p className="vg-draft-banner">{t('legal.draftBanner')}</p>
      <Markdown src={text} />
      <p><button type="button" className="vg-link-button" onClick={() => session.go(session.get().work ? 'paths' : 'top')}>{t('common.back')}</button></p>
      <Mascot />
    </section>
  )
}
