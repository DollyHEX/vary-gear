// SPDX-License-Identifier: GPL-2.0-or-later
// Python の json.dumps（初期設定）と同じ文字列を作る係と、
// 64bit の背番号（uid）を化けさせずに JSON を読む係。

/** 数字のまま書きたいが、JavaScript の数では持てないもの（uid など） */
export class RawNumber {
  constructor(readonly text: string) {
    if (!/^-?[0-9]+$/.test(text)) throw new Error('RawNumber には数字だけ入れられます')
  }
}

function pyString(s: string): string {
  let out = '"'
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    const ch = s[i]
    if (ch === '"') out += '\\"'
    else if (ch === '\\') out += '\\\\'
    else if (ch === '\n') out += '\\n'
    else if (ch === '\r') out += '\\r'
    else if (ch === '\t') out += '\\t'
    else if (ch === '\b') out += '\\b'
    else if (ch === '\f') out += '\\f'
    else if (c < 0x20 || c > 0x7e) out += '\\u' + c.toString(16).padStart(4, '0')
    else out += ch
  }
  return out + '"'
}

/** Python の json.dumps(obj) と同じ（区切り ", " と ": "、ASCII 以外は \uXXXX） */
export function pyDumps(v: unknown): string {
  if (v === null || v === undefined) return 'null'
  if (v instanceof RawNumber) return v.text
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error('有限でない数は書けません')
    if (Number.isInteger(v)) return String(v)
    return String(v)
  }
  if (typeof v === 'string') return pyString(v)
  if (Array.isArray(v)) return '[' + v.map(pyDumps).join(', ') + ']'
  if (typeof v === 'object') {
    const parts: string[] = []
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (val === undefined) continue
      parts.push(pyString(k) + ': ' + pyDumps(val))
    }
    return '{' + parts.join(', ') + '}'
  }
  throw new Error('書けない種類の値です')
}

/**
 * JSON を読む。"uid" の値は、数字のままでも文字として取り出す（化けさせない）。
 * 決まった大きさをこえる文字は読む前に止める。
 */
export function parseJsonKeepingUid(text: string, maxLength: number): unknown {
  if (text.length > maxLength) throw new Error('ファイルが大きすぎます')
  // JSON の中で、引用符の外にある "uid": <数字> だけを "uid": "<数字>" にする。
  // 文字列の中の \" は数えないように、1文字ずつ読む。
  let out = ''
  let inStr = false
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (inStr) {
      out += ch
      if (ch === '\\') {
        out += text[i + 1] ?? ''
        i += 2
        continue
      }
      if (ch === '"') inStr = false
      i++
      continue
    }
    if (ch === '"') {
      if (text.startsWith('"uid"', i)) {
        const m = /^"uid"\s*:\s*(-?[0-9]+)(?=\s*[,}])/.exec(text.slice(i, i + 64))
        if (m) {
          out += `"uid": "${m[1]}"`
          i += m[0].length
          continue
        }
      }
      inStr = true
      out += ch
      i++
      continue
    }
    out += ch
    i++
  }
  return JSON.parse(out)
}
