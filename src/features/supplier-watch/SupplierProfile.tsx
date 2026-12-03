import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Building2, ChevronRight, ChevronsRight, ExternalLink, Landmark, Plus, Users } from 'lucide-react'
import { useAddToShortlist, useSupplier } from '@/data/hooks'
import { cn } from '@/shared/lib'
import { Button, Card, DataTable, Momentum, SimilarityBar, type Col } from '@/shared/ui'
import { ModuleBar } from '@/shared/ModuleBar'
import { SUPPLIER_MODULE_ICON } from './SupplierWatch'

type Section = 'overview' | 'classification' | 'competitors'
const SECTIONS: { id: Section; label: string; icon: typeof Building2 }[] = [
  { id: 'overview', label: 'Overview', icon: Building2 },
  { id: 'classification', label: 'Company Classification', icon: Landmark },
  { id: 'competitors', label: 'Competitors', icon: Users },
]

export function SupplierProfile() {
  const { id } = useParams()
  const { data: supplier } = useSupplier(id)
  const add = useAddToShortlist()
  const [tocOpen, setTocOpen] = useState(false)

  if (!supplier) return <div className="p-10 text-sm text-muted">Loading supplier…</div>

  const jump = (s: Section) => document.getElementById(s)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div>
      <ModuleBar icon={SUPPLIER_MODULE_ICON} module="Supplier Watch" crumbs={[{ label: 'Supplier Discovery' }, { label: supplier.category }, { label: supplier.name, strong: true }]} />

      <div className="mx-auto flex max-w-[1500px] gap-6 px-6 py-10">
        {/* TOC 导轨 */}
        <aside className="relative w-[76px] shrink-0">
          <div className="sticky top-24 rounded-2xl border border-line bg-white py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <button onClick={() => setTocOpen(!tocOpen)} className="flex w-full justify-center py-2 text-muted hover:text-ink" aria-label="Toggle contents">
              {tocOpen ? <ChevronRight className="size-5 rotate-180" /> : <ChevronsRight className="size-5" />}
            </button>
            <div className="mx-3 h-px bg-line" />
            <div className="mt-3 flex flex-col items-center gap-2">
              {SECTIONS.map((s) => (
                <button key={s.id} onClick={() => jump(s.id)} title={s.label} className="flex size-12 items-center justify-center rounded-xl hover:bg-slate-100"><s.icon className="size-5" /></button>
              ))}
            </div>
          </div>
          {tocOpen && (
            <div className="absolute left-[88px] top-0 z-20 w-[300px] rounded-2xl border border-line bg-white shadow-[0_12px_32px_rgba(15,23,42,0.14)]">
              <div className="flex items-center justify-between border-b border-line px-6 py-5">
                <span className="text-lg font-medium">Table of Contents</span>
                <button onClick={() => setTocOpen(false)}><ChevronsRight className="size-5 rotate-180" /></button>
              </div>
              <div className="p-3">
                {SECTIONS.map((s) => (
                  <button key={s.id} onClick={() => jump(s.id)} className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-base hover:bg-slate-50"><s.icon className="size-5 text-brand" /> {s.label}</button>
                ))}
              </div>
            </div>
          )}
        </aside>

        <div className="min-w-0 flex-1">
          {/* 头部 */}
          <div className="flex items-start justify-between gap-6">
            <h1 className="text-4xl font-bold tracking-tight">{supplier.name}</h1>
            <Button onClick={() => add.mutate({ supplierId: supplier.id, categoryId: 'cat-corn' })} disabled={add.isSuccess}>
              {add.isSuccess ? 'Added to shortlist' : <><Plus className="size-4" /> Supplier Shortlist</>}
            </Button>
          </div>

          <div className="mt-8 grid gap-6 text-sm md:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="text-xs text-muted">Company Description</div>
              <p className="mt-1 text-sm leading-relaxed">{supplier.description || 'No description available.'}</p>
            </div>
            <div className="space-y-3">
              <div><div className="text-xs text-muted">Website</div>{supplier.website ? <span className="flex items-center gap-1 text-link">{supplier.website} <ExternalLink className="size-3.5" /></span> : '-'}</div>
              <div><div className="text-xs text-muted">HQ Location</div>{supplier.hq ?? '-'}</div>
            </div>
            <div className="space-y-3">
              <div><div className="text-xs text-muted">Contact Number</div>{supplier.phone ?? '-'}</div>
              <div><div className="text-xs text-muted">DUNS Number</div><span className="tnum">{supplier.duns}</span></div>
            </div>
            <div><div className="text-xs text-muted">Contact Email</div>{supplier.website ? `contact@${supplier.website}` : '-'}</div>
          </div>

          {/* Overview */}
          <Card id="overview" className="mt-8 scroll-mt-24">
            <div className="border-b border-line px-6 py-4"><h2 className="text-xl font-semibold tracking-tight">Overview</h2></div>
            <div className="grid gap-8 p-6 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <div className="flex items-center gap-1 text-xs text-muted">Momentum Score <CircleInfo /></div>
                <div className="mt-2"><Momentum value={supplier.momentum} /></div>
              </div>
              <div className="space-y-3">
                <div><div className="text-xs text-muted">Year Founded</div>{supplier.year_founded ?? '-'}</div>
                <div><div className="text-xs text-muted">Total Funding</div>{supplier.total_funding ?? '-'}</div>
              </div>
              <div className="space-y-3">
                <div><div className="text-xs text-muted">Employees</div>{supplier.employees ?? '-'}</div>
                <div><div className="text-xs text-muted">Categories</div><span className="text-link">{supplier.category}</span></div>
              </div>
              <div className="space-y-3">
                <div><div className="text-xs text-muted">Revenue</div>{supplier.revenue ?? '-'}</div>
                <div><div className="text-xs text-muted">Operating Locations</div>{supplier.locations.slice(0, 2).map((l) => <div key={l}>{l}</div>)}{supplier.locations.length > 2 && <div className="text-link">+ {supplier.locations.length - 2} More</div>}</div>
                <div><div className="text-xs text-muted">Diversity</div>{supplier.diversity ?? '-'}</div>
              </div>
            </div>
          </Card>

          {/* Company Classification */}
          <Card id="classification" className="mt-8 scroll-mt-24">
            <div className="border-b border-line px-6 py-4"><h2 className="text-xl font-semibold tracking-tight">Company Classification</h2></div>
            <DataTable
              rows={supplier.naics}
              rowKey={(n) => n.code}
              columns={[
                { key: 'type', header: 'Type', render: () => 'NAICS', sortValue: () => 0 },
                { key: 'code', header: 'Code', render: (n) => <span className="tnum">{n.code}</span>, sortValue: (n) => n.code },
                { key: 'name', header: 'Name', render: (n) => n.name, sortValue: (n) => n.name },
                { key: 'level', header: 'Level', render: (n) => <span className="block text-center">{n.level}</span>, sortValue: (n) => n.level },
              ]}
            />
            <div className="border-t border-line py-3 text-center"><button className="inline-flex items-center gap-1 text-sm font-medium text-link hover:underline">View All <ChevronDownIcon /></button></div>
          </Card>

          {/* Competitors */}
          <Card id="competitors" className="mt-8 scroll-mt-24">
            <div className="px-6 py-5">
              <h2 className="text-xl font-semibold tracking-tight">Competitors</h2>
              <p className="mt-1 text-sm text-muted">Closest competitors ranked by a similarity score.</p>
            </div>
            <div className="border-y border-line bg-slate-50/60 px-6 py-3 text-sm">Displaying <b>{supplier.competitors.length}</b> of <b>{supplier.competitors.length}</b></div>
            <DataTable
              rows={supplier.competitors}
              rowKey={(c) => c.name}
              columns={[
                { key: 'name', header: 'Name', render: (c) => <span className="flex items-center gap-2 font-medium"><span className="size-4 rounded bg-violet-100" />{c.name}</span>, sortValue: (c) => c.name },
                { key: 'sim', header: 'Similarity Score', render: (c) => <SimilarityBar value={c.similarity} />, sortValue: (c) => c.similarity },
                { key: 'mom', header: 'Momentum Score', render: (c) => <Momentum value={c.momentum} />, sortValue: (c) => c.momentum },
                { key: 'emp', header: 'Employees', render: (c) => c.employees, sortValue: (c) => c.employees },
                { key: 'hq', header: 'HQ Location', render: (c) => c.hq },
              ]}
            />
          </Card>

          <Link to="/supplier-watch/discovery/results" className="mt-6 inline-flex items-center gap-1 text-sm text-link hover:underline"><ChevronRight className="size-4 rotate-180" /> Back to results</Link>
        </div>
      </div>
    </div>
  )
}

function CircleInfo() {
  return <span className="inline-flex size-3.5 items-center justify-center rounded-full border border-muted text-[9px] text-muted">i</span>
}
function ChevronDownIcon() {
  return (
    <svg viewBox="0 0 16 16" className={cn('size-4')} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M4 6l4 4 4-4" /></svg>
  )
}
