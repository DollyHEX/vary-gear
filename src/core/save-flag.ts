// SPDX-License-Identifier: GPL-2.0-or-later
// 「デバイスに保存」のスイッチ（ビルドのときに決める）。
//   VITE_DEVICE_SAVE=off … 準備中（見学・読む・ファイル保存まで）
//   それ以外（なし・on） … 使える

export type SaveFlag = 'on' | 'off'

export function saveFlag(): SaveFlag {
  const v = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_DEVICE_SAVE
  return v === 'off' ? 'off' : 'on'
}

export interface SaveGate { ok: boolean; reason?: 'notReady' }

export function saveGate(o: { flag: SaveFlag; isMock: boolean }): SaveGate {
  if (o.isMock) return { ok: true }
  if (o.flag === 'off') return { ok: false, reason: 'notReady' }
  return { ok: true }
}
