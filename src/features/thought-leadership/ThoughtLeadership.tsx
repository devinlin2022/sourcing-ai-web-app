import { useState } from 'react'
import { Lightbulb, LayoutGrid, Rows3, Search, Download, CalendarDays } from 'lucide-react'
import { useThoughtItems } from '@/data/hooks'
import type { ThoughtItem } from '@/data/types'
import { cn } from '@/shared/lib'
import { Card, SelectBox } from '@/shared/ui'
import { ModuleBar } from '@/shared/ModuleBar'

const CATEGORIES = ['All', 'Procurement Shorts', 'Espresso Live Events', 'Procurement Espresso', 'The Source', 'Insights', 'Reports', 'My Library']
const TYPES = ['All types', 'Special Report', 'Report', 'Espresso Live Event', 'Procurement Shorts']

function Thumb({ kind }: { kind: ThoughtItem['thumb'] }) {
  if (kind === 'beige') {
    return (
      <div className="flex h-32 w-full items-center justify-center bg-[#efe6cf]">
        <div className="flex size-16 items-center justify-center rounded-full bg-[#1e3a8a] text-[8px] text-amber-200 ring-4 ring-[#c9b98b]">BEROE BEIGE BOOK</div>
      </div>
    )
  }
  if (kind === 'award') {
    return <div className="flex h-32 w-full items-center bg-gradient-to-br from-sky-300 via-indigo-300 to-orange-200 p-3"><span className="text-base font-medium leading-tight text-white drop-shadow">Procurement Awards 2025</span></div>
  }
  return (
    <div className="relative h-32 w-full bg-gradient-to-br from-indigo-600 to-violet-600">
      <span className="absolute left-1/2 top-1/2 size-5 -translate-x-1/2 rounded-full bg-red-600 shadow" />
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="absolute bottom-6 size-1.5 rounded-b bg-white" style={{ left: `${38 + i * 6}%`, height: 14 + (i % 2) * 4 }} />
      ))}
      <span className="absolute bottom-2 right-2 flex size-6 items-center justify-center rounded-full bg-white text-violet-600"><FileIcon /></span>
    </div>
  )
}
function FileIcon() {
  return <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 2h5l3 3v9H4z" /><path d="M9 2v3h3" /></svg>
}

export function ThoughtLeadership() {
  const { data: items = [] } = useThoughtItems()
  const [scope, setScope] = useState<'All' | 'Current' | 'Archive'>('All')
  const [category, setCategory] = useState('All')
  const [q, setQ] = useState('')
  const [type, setType] = useState('All types')
  const [sort, setSort] = useState('Newest')
  const [view, setView] = useState<'list' | 'grid'>('list')

  const filtered = items
    .filter((i) => (category === 'All' ? true : i.category === category || (category === 'My Library' && false)))
    .filter((i) => (type === 'All types' ? true : i.type === type))
    .filter((i) => i.title.toLowerCase().includes(q.toLowerCase()) || i.summary.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime())
  const shown = sort === 'Newest' ? filtered : [...filtered].reverse()

  return (
    <div>
      <ModuleBar
        icon={<Lightbulb className="size-6 text-fuchsia-600" />}
        module="Thought Leadership"
        right={
          <div className="flex items-center gap-2 text-sm text-muted">
            Sort by:
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="h-9 rounded-lg border border-line bg-white px-2">
              <option>Newest</option>
              <option>Oldest</option>
            </select>
            <button onClick={() => setView('list')} className={cn('flex h-9 w-9 items-center justify-center rounded-lg', view === 'list' ? 'bg-brand text-white' : 'border border-line bg-white')} aria-label="List view"><Rows3 className="size-4" /></button>
            <button onClick={() => setView('grid')} className={cn('flex h-9 w-9 items-center justify-center rounded-lg', view === 'grid' ? 'bg-brand text-white' : 'border border-line bg-white')} aria-label="Grid view"><LayoutGrid className="size-4" /></button>
          </div>
        }
      />
      <div className="border-b border-line bg-white px-6">
        <div className="mx-auto flex max-w-[1100px] gap-2 py-3">
          {(['All', 'Current', 'Archive'] as const).map((s) => (
            <button key={s} onClick={() => setScope(s)} className={cn('rounded-lg px-4 py-1.5 text-sm', scope === s ? 'bg-brand-soft text-brand' : 'text-ink hover:bg-slate-100')}>{s}</button>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-[1100px] px-6 py-10">
        <Card className="p-6">
          <div className="flex flex-wrap gap-1">
            {CATEGORIES.map((c) => (
              <button key={c} onClick={() => setCategory(c)} className={cn('rounded-lg px-3 py-1.5 text-sm', category === c ? 'bg-brand-soft text-brand ring-1 ring-brand-border' : 'text-ink hover:bg-slate-100')}>{c}</button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <label className="flex h-10 w-72 items-center gap-2 rounded-lg border border-line px-3 text-sm"><Search className="size-4 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Thought Leadership" className="flex-1 bg-transparent outline-none" /></label>
            <span className="text-xs text-muted">TYPE</span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{type}</span>
            <select value={type} onChange={(e) => setType(e.target.value)} className="h-9 rounded-lg border border-line bg-white px-2 text-sm">{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          </div>
          <div className="mt-5 border-t border-line pt-4 text-sm">{shown.length} items</div>

          <ul className="mt-4 divide-y divide-line">
            {shown.map((t) => (
              <li key={t.id} className={cn('group', view === 'list' ? 'grid grid-cols-[160px_1fr] gap-5 py-5' : 'grid grid-cols-[220px_1fr] gap-5 py-5')}>
                <div className={cn('overflow-hidden rounded-lg', view === 'grid' && 'row-span-2')}><Thumb kind={t.thumb} /></div>
                <div>
                  <h3 className="text-lg font-medium group-hover:text-link">{t.title}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">{t.summary}</p>
                  <div className="mt-3 flex items-center gap-2 text-sm">
                    <span className="text-link">{t.type}</span> · {t.source} · {t.published_at}
                  </div>
                </div>
              </li>
            ))}
            {shown.length === 0 && <li className="py-10 text-center text-sm text-muted">No items match your filters.</li>}
          </ul>
        </Card>
      </div>
    </div>
  )
}
