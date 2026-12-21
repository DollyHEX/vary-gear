// SPDX-License-Identifier: GPL-2.0-or-later
// バックアップ・下書き・メモをブラウザの中にしまう。
// キーボードごと（背番号ごと）に分けて、まざらないようにする。

import type { KV } from './storage'
import type { VaryGearExtra } from './vil'

export interface Backup { id: string; uid: string; at: string; label: string; vil: string }
export interface Draft { uid: string; at: string; keymap: number[][][]; encoders: [number, number][][] }

const MAX_BACKUPS = 20

function stamp(d = new Date()) {
  return d.toISOString()
}

export async function saveBackup(kv: KV, uid: string, vil: string, label: string, now = new Date()): Promise<Backup> {
  const id = `backup:${uid}:${stamp(now)}:${Math.random().toString(36).slice(2, 6)}`
  const b: Backup = { id, uid, at: stamp(now), label, vil }
  await kv.set(id, b)
  const all = await kv.keys(`backup:${uid}:`)
  for (const k of all.slice(0, Math.max(0, all.length - MAX_BACKUPS))) await kv.del(k)
  return b
}

export async function listBackups(kv: KV, uid: string): Promise<Backup[]> {
  const keys = await kv.keys(`backup:${uid}:`)
  const out: Backup[] = []
  for (const k of keys.reverse()) {
    const b = await kv.get<Backup>(k)
    if (b) out.push(b)
  }
  return out
}

export async function saveDraft(kv: KV, d: Draft) {
  await kv.set(`draft:${d.uid}`, d)
}
export async function loadDraft(kv: KV, uid: string) {
  return kv.get<Draft>(`draft:${uid}`)
}
export async function clearDraft(kv: KV, uid: string) {
  await kv.del(`draft:${uid}`)
}

/** メモ・アイコン・レイヤーの名前など（Vary Gear だけの情報）。キーボードごと */
export async function saveExtra(kv: KV, uid: string, e: VaryGearExtra) {
  await kv.set(`extra:${uid}`, e)
}
export async function loadExtra(kv: KV, uid: string): Promise<VaryGearExtra | undefined> {
  return kv.get<VaryGearExtra>(`extra:${uid}`)
}

/** ファイル名に使う日時（2026-12-21_1730） */
export function fileStamp(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`
}

/** ファイル名に使えない文字をのぞく */
export function safeFileName(s: string) {
  return s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\s+/g, '_').slice(0, 60) || 'keyboard'
}
