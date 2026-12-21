// SPDX-License-Identifier: GPL-2.0-or-later
// ファイルをダウンロードさせる（このパソコンの中だけ。どこにも送らない）

export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadText(name: string, text: string, type = 'application/json') {
  downloadBlob(name, new Blob([text], { type: `${type};charset=utf-8` }))
}

/** ファイルを文字で読む（大きすぎるものは読む前に止める） */
export function readFileText(file: File, maxBytes: number): Promise<string> {
  if (file.size > maxBytes) return Promise.reject(new Error('too-big'))
  return file.text()
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // うまくいかないときは、昔ながらのやりかた
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}
