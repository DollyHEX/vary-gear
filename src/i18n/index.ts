// SPDX-License-Identifier: GPL-2.0-or-later
// 画面のことば。ぜんぶ辞書（ja / en / zh-Hant）から引く。
import { useSyncExternalStore } from 'react'
import ja from './ja.json'
import en from './en.json'
import zhHant from './zh-Hant.json'

export type Lang = 'ja' | 'en' | 'zh-Hant'
export const LANGS: Lang[] = ['ja', 'en', 'zh-Hant']
type Dict = Record<string, unknown>
const DICTS: Record<Lang, Dict> = { ja, en, 'zh-Hant': zhHant }
const STORE_KEY = 'vg-lang'

function detect(): Lang {
  try {
    const saved = localStorage.getItem(STORE_KEY)
    if (saved && (LANGS as string[]).includes(saved)) return saved as Lang
  } catch { /* 読めないときは気にしない */ }
  const nav = typeof navigator !== 'undefined' ? navigator.language || '' : ''
  if (/^zh/i.test(nav)) return 'zh-Hant'
  if (/^ja/i.test(nav)) return 'ja'
  if (nav) return 'en'
  return 'ja'
}

let current: Lang = detect()
const listeners = new Set<() => void>()

export function getLang(): Lang {
  return current
}

export function setLang(l: Lang) {
  current = l
  try { localStorage.setItem(STORE_KEY, l) } catch { /* 保存できなくても動く */ }
  if (typeof document !== 'undefined') document.documentElement.lang = l
  for (const f of listeners) f()
}

function lookup(d: Dict, key: string): string | undefined {
  let cur: unknown = d
  for (const part of key.split('.')) {
    if (!cur || typeof cur !== 'object') return undefined
    cur = (cur as Dict)[part]
  }
  return typeof cur === 'string' ? cur : undefined
}

/** ことばを引く。{{name}} を入れかえる。見つからないときは日本語、それもなければキー */
export function t(key: string, vars?: Record<string, string | number>, lang: Lang = current): string {
  let s = lookup(DICTS[lang], key) ?? lookup(DICTS.ja, key) ?? key
  if (vars) s = s.replace(/\{\{(\w+)\}\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : ''))
  return s
}

export function has(key: string, lang: Lang = current): boolean {
  return lookup(DICTS[lang], key) !== undefined || lookup(DICTS.ja, key) !== undefined
}

/** ことばが変わったときに呼んでもらう（画面の外で使う） */
export function onLangChange(f: () => void) {
  listeners.add(f)
}

/** 画面をことばの切りかえに合わせる */
export function useLang(): Lang {
  return useSyncExternalStore(
    (f) => { listeners.add(f); return () => listeners.delete(f) },
    () => current,
    () => current,
  )
}

/** 辞書のひとかたまり（検索用など） */
export function section(key: string, lang: Lang = current): Record<string, string> {
  const get = (d: Dict) => {
    let cur: unknown = d
    for (const p of key.split('.')) cur = cur && typeof cur === 'object' ? (cur as Dict)[p] : undefined
    return (cur && typeof cur === 'object' ? cur : {}) as Record<string, string>
  }
  return { ...get(DICTS.ja), ...get(DICTS[lang]) }
}
