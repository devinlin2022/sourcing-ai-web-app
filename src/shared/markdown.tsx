import type { ReactNode } from 'react'
import { Fragment } from 'react'

// 轻量 Markdown 渲染：只支持 Abi 会输出的子集（加粗、斜体、行内代码、无序/有序列表、段落）。
// 不引入第三方库，避免把不可信 HTML 直接塞进 DOM。

function inline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const tok = m[0]
    if (tok.startsWith('**')) out.push(<strong key={`${keyPrefix}-b${i++}`}>{tok.slice(2, -2)}</strong>)
    else if (tok.startsWith('`')) out.push(<code key={`${keyPrefix}-c${i++}`} className="rounded bg-black/10 px-1 py-0.5 text-[13px]">{tok.slice(1, -1)}</code>)
    else out.push(<em key={`${keyPrefix}-i${i++}`}>{tok.slice(1, -1)}</em>)
    last = m.index + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function isBullet(line: string) {
  return /^\s*[-*•]\s+/.test(line)
}
function isNumbered(line: string) {
  return /^\s*\d+[.)]\s+/.test(line)
}
const stripMarker = (line: string) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '')
const stripHeading = (line: string) => line.replace(/^#{1,6}\s*/, '')

export function renderMarkdown(text: string): ReactNode {
  const blocks = text.replace(/\r\n/g, '\n').split(/\n{2,}/)
  return blocks.map((raw, bi) => {
    const lines = raw.split('\n').filter((l) => l.trim())
    if (!lines.length) return null
    const key = `md${bi}`
    if (lines.length === 1 && /^#{1,6}\s/.test(lines[0])) {
      return <p key={key} className="font-semibold">{inline(stripHeading(lines[0]), key)}</p>
    }
    if (lines.every(isBullet)) {
      return (
        <ul key={key} className="list-disc space-y-1 pl-5">
          {lines.map((l, i) => (
            <li key={`${key}-${i}`}>{inline(stripMarker(l), `${key}-${i}`)}</li>
          ))}
        </ul>
      )
    }
    if (lines.every(isNumbered)) {
      return (
        <ol key={key} className="list-decimal space-y-1 pl-5">
          {lines.map((l, i) => (
            <li key={`${key}-${i}`}>{inline(stripMarker(l), `${key}-${i}`)}</li>
          ))}
        </ol>
      )
    }
    // 普通段落：同一块内的单换行保留
    return (
      <p key={key}>
        {lines.map((l, i) => (
          <Fragment key={`${key}-${i}`}>
            {inline(l, `${key}-${i}`)}
            {i < lines.length - 1 && <br />}
          </Fragment>
        ))}
      </p>
    )
  })
}
