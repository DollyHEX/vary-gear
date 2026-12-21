// SPDX-License-Identifier: GPL-2.0-or-later
// 背番号（uid）。64bit なので、いつも「文字」で持つ。数字の入れもの（Number）にしない。

export function isUid(s: unknown): s is string {
  return typeof s === 'string' && /^\d{1,20}$/.test(s) && BigInt(s) < 1n << 64n
}

/** Vial アプリに出る16進の形（例 29DB7A8BA3845B50） */
export function uidHex(uid: string): string {
  return BigInt(uid).toString(16).toUpperCase().padStart(16, '0')
}

/** 画面に出す短い形（さいごの6けた） */
export function uidShort(uid: string): string {
  return uidHex(uid).slice(-6)
}

export function sameUid(a: string | null | undefined, b: string | null | undefined) {
  return !!a && !!b && a === b
}
