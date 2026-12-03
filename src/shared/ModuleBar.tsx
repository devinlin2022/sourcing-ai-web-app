import { ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from './lib'

// 模块标题栏：图标 + 模块名 + 面包屑/编码，右侧为「上一项 / 下一项」
export function ModuleBar({
  icon,
  module,
  crumbs,
  right,
  codeItems,
}: {
  icon: ReactNode
  module: string
  crumbs?: { label: string; to?: string; strong?: boolean }[]
  codeItems?: string[]
  right?: ReactNode
}) {
  return (
    <div className="flex h-14 items-center border-b border-line bg-white px-6 text-sm">
      <span className="mr-3 flex items-center gap-3 font-semibold">
        <span className="text-brand">{icon}</span>
        {module}
      </span>
      {crumbs?.map((c, i) => (
        <span key={i} className="flex items-center">
          {(i > 0 || module) && <ChevronRight className="mx-2 size-4 text-muted" />}
          <span className={cn(c.strong ? 'font-semibold text-ink' : 'text-muted')}>{c.label}</span>
        </span>
      ))}
      {codeItems?.map((c) => (
        <span key={c} className="ml-6 text-muted">
          {c}
        </span>
      ))}
      <div className="ml-auto flex items-center gap-6">{right}</div>
    </div>
  )
}

export function PrevNext({ onPrev, onNext, canPrev }: { onPrev?: () => void; onNext?: () => void; canPrev?: boolean }) {
  return (
    <>
      <button onClick={onPrev} disabled={!canPrev} className="flex items-center gap-1 text-sm font-medium disabled:opacity-40 hover:opacity-80">
        <ChevronLeft className="size-5" /> Previous
      </button>
      <button onClick={onNext} className="flex items-center gap-1 text-sm font-medium hover:opacity-80">
        Next <ChevronRight className="size-5" />
      </button>
    </>
  )
}
