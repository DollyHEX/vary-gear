// SPDX-License-Identifier: GPL-2.0-or-later
// 小さな Markdown → React（innerHTML を使わない）。
// 使えるもの：見出し・段落・箇条書き・番号つき・引用・表・区切り線・**太字**・`コード`
import type { ReactNode } from 'react'

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*([^*]+)\*\*|`([^`]+)`)/g
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    if (m[2] !== undefined) out.push(<strong key={`${key}-${i++}`}>{m[2]}</strong>)
    else out.push(<code key={`${key}-${i++}`}>{m[3]}</code>)
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function cells(line: string): string[] {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
}

export interface MdHeading { level: number; text: string; id: string }

export function headingsOf(src: string): MdHeading[] {
  return src.split('\n').flatMap((l, i) => {
    const m = /^(#{1,3})\s+(.*)$/.exec(l)
    return m ? [{ level: m[1].length, text: m[2].trim(), id: `h-${i}` }] : []
  })
}

export function Markdown({ src }: { src: string }) {
  const lines = src.replace(/\r\n?/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let i = 0
  while (i < lines.length) {
    const l = lines[i]
    const k = `b${i}`
    if (!l.trim()) { i++; continue }
    const h = /^(#{1,4})\s+(.*)$/.exec(l)
    if (h) {
      const level = Math.min(h[1].length + 1, 5)
      const Tag = (`h${level}`) as 'h2'
      blocks.push(<Tag key={k} id={`h-${i}`}>{inline(h[2], k)}</Tag>)
      i++
      continue
    }
    if (/^\s*-{3,}\s*$/.test(l)) { blocks.push(<hr key={k} />); i++; continue }
    if (l.startsWith('>')) {
      const buf: string[] = []
      while (i < lines.length && lines[i].startsWith('>')) buf.push(lines[i++].replace(/^>\s?/, ''))
      blocks.push(<blockquote key={k}><Markdown src={buf.join('\n')} /></blockquote>)
      continue
    }
    if (/^\s*\|/.test(l) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const head = cells(l)
      i += 2
      const rows: string[][] = []
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(cells(lines[i++]))
      blocks.push(
        <div key={k} className="vg-doc-table"><table>
          <thead><tr>{head.map((c, j) => <th key={j}>{inline(c, `${k}h${j}`)}</th>)}</tr></thead>
          <tbody>{rows.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j}>{inline(c, `${k}r${ri}c${j}`)}</td>)}</tr>)}</tbody>
        </table></div>,
      )
      continue
    }
    const li = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(l)
    if (li) {
      const ordered = /\d+\./.test(li[2])
      const items: { text: string; sub: string[] }[] = []
      while (i < lines.length) {
        const m = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(lines[i])
        if (!m) {
          if (/^\s{2,}\S/.test(lines[i]) && items.length) { items[items.length - 1].sub.push(lines[i].trim()); i++; continue }
          break
        }
        if (m[1].length >= 2 && items.length) items[items.length - 1].sub.push(m[3])
        else items.push({ text: m[3], sub: [] })
        i++
      }
      const List = ordered ? 'ol' : 'ul'
      blocks.push(
        <List key={k}>{items.map((it, j) => (
          <li key={j}>{inline(it.text, `${k}i${j}`)}{it.sub.length > 0 && <ul>{it.sub.map((s, si) => <li key={si}>{inline(s, `${k}i${j}s${si}`)}</li>)}</ul>}</li>
        ))}</List>,
      )
      continue
    }
    const buf: string[] = []
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|>|\s*\||\s*([-*]|\d+\.)\s|\s*-{3,}\s*$)/.test(lines[i])) buf.push(lines[i++])
    blocks.push(<p key={k}>{buf.flatMap((b, j) => (j ? [<br key={`br${j}`} />, ...inline(b, `${k}l${j}`)] : inline(b, `${k}l${j}`)))}</p>)
  }
  return <>{blocks}</>
}
