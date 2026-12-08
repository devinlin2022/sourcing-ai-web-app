import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowUpRight,
  Boxes,
  ChevronRight,
  ChevronsRight,
  CheckCircle2,
  CircleHelp,
  Download,
  FileText,
  Gauge as GaugeIcon,
  Layers,
  Lock,
  Pencil,
  Plus,
  EllipsisVertical,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wrench,
  Users,
} from 'lucide-react'
import { useAdvisories, useCategories, useCategory, useDeleteCategory, useFeature, useReports, useTotalSpend, useUi } from '@/data/hooks'
import type { CategoryRow } from '@/data/types'
import { cn, money, prettyDate } from '@/shared/lib'
import { Button, Card, DataTable, Divider, EmptyState, Gauge, HBar, Pill, SearchBox, type Col, ViewAll } from '@/shared/ui'
import { ModuleBar } from '@/shared/ModuleBar'
import { CategoryFormModal } from './AddCategoryModal'

/* =============================== 品类列表 =============================== */
export function CategoryList() {
  const { data: categories = [] } = useCategories()
  const { data: totalSpend } = useTotalSpend()
  const remove = useDeleteCategory()
  const [pageSize, setPageSize] = useState(10)
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [addOpen, setAddOpen] = useState(false)
  const [editing, setEditing] = useState<CategoryRow | null>(null)
  const [created, setCreated] = useState<CategoryRow | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<CategoryRow | null>(null)

  const filtered = categories.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()))
  const size = pageSize === 0 ? filtered.length || 1 : pageSize
  const rows = filtered.slice((page - 1) * size, page * size)

  const cols: Col<CategoryRow>[] = [
    { key: 'name', header: 'Category', render: (r) => <Link to={`/category-watch/${r.slug}`} className="font-medium text-link hover:underline">{r.name}</Link>, sortValue: (r) => r.name.toLowerCase() },
    { key: 'industry', header: 'Industry', render: (r) => r.industry || <span className="text-muted">—</span> },
    { key: 'spend', header: 'Spend', render: (r) => <span className="tnum">{money(r.spend)}</span>, sortValue: (r) => r.spend },
    { key: 'bench', header: 'Benchmarks', render: (r) => (r.benchmark_count ? <Link to={`/category-watch/${r.slug}#benchmarking`} className="font-medium text-link hover:underline">{r.benchmark_count}</Link> : <Link to={`/category-watch/${r.slug}/benchmark/cost-optimization`} className="whitespace-nowrap font-medium text-link hover:underline">Start benchmark</Link>) },
    { key: 'reports', header: 'Reports', render: (r) => <Link to={`/category-watch/${r.slug}#reports`} className="tnum hover:underline">{r.report_count}</Link>, sortValue: (r) => r.report_count },
    { key: 'more', header: '', render: (r) => <CategoryRowMenu category={r} onEdit={() => setEditing(r)} onDelete={() => setConfirmDelete(r)} />, width: '56px' },
  ]

  return (
    <div>
      <ModuleBar icon={<Layers className="size-6" />} module="Category Watch" right={<Button onClick={() => setAddOpen(true)}><Plus className="size-4" /> Add Category</Button>} />
      <div className="mx-auto max-w-[1500px] px-6 py-10">
        {created && (
          <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-900">
            <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
            <span><b>{created.name}</b> was added with {money(created.spend)} annual spend. No benchmark was created automatically.</span>
            <Link to={`/category-watch/${created.slug}/benchmark/cost-optimization`} className="ml-auto font-semibold text-emerald-800 hover:underline">Build benchmark →</Link>
            <button onClick={() => setCreated(null)} className="text-emerald-700 hover:text-emerald-950" aria-label="Dismiss">×</button>
          </div>
        )}
        {notice && (
          <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-900">
            <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
            <span>{notice}</span>
            <button onClick={() => setNotice(null)} className="ml-auto text-emerald-700 hover:text-emerald-950" aria-label="Dismiss">×</button>
          </div>
        )}
        {/* KPI */}
        <div className="mb-8 flex gap-5">
          <div className="w-[360px] rounded-2xl border border-line bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="text-base">Total Spend :</div>
            <div className="tnum mt-1 text-4xl font-medium text-brand">{totalSpend !== undefined ? `$${totalSpend.toFixed(1)}m` : '--'}</div>
          </div>
          <div className="w-[360px] rounded-2xl border border-line bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="text-base">Total Categories :</div>
            <div className="tnum mt-1 text-4xl font-medium text-brand">{categories.length}</div>
          </div>
        </div>

        {/* 表格 */}
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
            <div className="text-base">
              Displaying <span className="font-semibold">{rows.length}</span> of <span className="font-semibold">{filtered.length}</span>
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-muted">
                Display:
                <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }} className="h-10 rounded-lg border border-line bg-white px-3 pr-8 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                  <option value={10}>10 Results</option>
                  <option value={25}>25 Results</option>
                  <option value={0}>All</option>
                </select>
              </label>
              <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1) }} placeholder="Search" className="w-72" />
            </div>
          </div>
          <DataTable columns={cols} rows={rows} rowKey={(r) => r.id} defaultSort="name" />
          <div className="flex items-center justify-between px-6 py-3 text-sm text-muted">
            <span>Page {page}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={page * size >= filtered.length} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          </div>
        </Card>
      </div>
      <CategoryFormModal
        open={addOpen || Boolean(editing)}
        category={editing}
        onClose={() => { setAddOpen(false); setEditing(null) }}
        onSaved={(category) => {
          if (editing) {
            setNotice(`${category.name} was updated.`)
            setEditing(null)
          } else {
            setCreated(category)
            setAddOpen(false)
          }
        }}
      />
      <DeleteCategoryDialog
        category={confirmDelete}
        pending={remove.isPending}
        error={remove.error?.message ?? null}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && remove.mutate(confirmDelete.id, {
          onSuccess: () => {
            setNotice(`${confirmDelete.name} was deleted.`)
            setConfirmDelete(null)
          },
        })}
      />
    </div>
  )
}

function CategoryRowMenu({ category, onEdit, onDelete }: { category: CategoryRow; onEdit: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  // 06_category_manage.sql relaxes RLS so authenticated users can update/delete
  // shared sample categories (created_by IS NULL) as well as their own.
  // Demo mock mirrors this by storing a removed-set / override map in localStorage.
  const canManage = true
  useEffect(() => {
    const onDoc = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])
  return (
    <div ref={ref} className="relative flex justify-end">
      <button
        onClick={() => setOpen((value) => !value)}
        className="rounded-lg p-1 text-muted hover:bg-slate-100 hover:text-ink"
        aria-label={`Actions for ${category.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <EllipsisVertical className="size-4" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-8 z-50 w-40 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-[0_12px_32px_rgba(15,23,42,0.14)]">
          <button
            role="menuitem"
            disabled={!canManage}
            title="Edit this category"
            onClick={() => { setOpen(false); onEdit() }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-muted"
          >
            <Pencil className="size-4" /> Edit
          </button>
          <button
            role="menuitem"
            disabled={!canManage}
            title="Delete this category"
            onClick={() => { setOpen(false); onDelete() }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:text-muted"
          >
            <Trash2 className="size-4" /> Delete
          </button>
        </div>
      )}
    </div>
  )
}

function DeleteCategoryDialog({ category, pending, error, onCancel, onConfirm }: { category: CategoryRow | null; pending: boolean; error: string | null; onCancel: () => void; onConfirm: () => void }) {
  if (!category) return null
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && !pending && onCancel()}>
      <section role="dialog" aria-modal="true" aria-labelledby="delete-category-title" className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-[0_24px_80px_rgba(15,23,42,0.28)]">
        <div className="flex items-start gap-3 border-b border-line px-7 py-6">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600"><Trash2 className="size-5" /></span>
          <div>
            <h2 id="delete-category-title" className="text-xl font-semibold tracking-tight">Delete category</h2>
            <p className="mt-1 text-sm text-muted">This removes <b>{category.name}</b> ({money(category.spend)} annual spend) from your workspace. Benchmarks and RFx sessions linked to this category may become unreachable.</p>
          </div>
        </div>
        {error && <p className="mx-7 mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2 px-7 py-5">
          <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>Cancel</Button>
          <Button type="button" onClick={onConfirm} disabled={pending} className="bg-red-600 hover:bg-red-700">
            {pending ? 'Deleting…' : 'Delete category'}
          </Button>
        </div>
      </section>
    </div>
  )
}

/* =============================== 品类详情 =============================== */
const SECTIONS = [
  { id: 'overview', label: 'Overview', icon: RowsIcon },
  { id: 'mmd', label: 'MMD', icon: TrendingUp },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'tools', label: 'Tools', icon: Wrench },
  { id: 'benchmarking', label: 'Benchmarking', icon: GaugeIcon },
  { id: 'suppliers', label: 'Suppliers', icon: Users },
]
function RowsIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M4 10h16M9 10v10" />
    </svg>
  )
}

export function CategoryDetail() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { data: categories = [] } = useCategories()
  const { data: category } = useCategory(slug)
  const { data: advisories = [] } = useAdvisories(category?.id)
  const { data: reports = [] } = useReports(category?.id)
  const { tocOpen, setTocOpen } = useUi()
  const mmdAllowed = useFeature('mmd')
  const riskAllowed = useFeature('risk_mitigation')
  const [repQ, setRepQ] = useState('')
  const visibleReports = reports.filter((r) => r.name.toLowerCase().includes(repQ.toLowerCase()))

  const idx = categories.findIndex((c) => c.slug === slug)
  const prev = idx > 0 ? categories[idx - 1] : null
  const next = idx >= 0 && idx < categories.length - 1 ? categories[idx + 1] : null
  const go = (c: CategoryRow | null | undefined) => c && navigate(`/category-watch/${c.slug}`)

  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div>
      <ModuleBar
        icon={<Layers className="size-6" />}
        module="Category Watch"
        crumbs={[{ label: category?.name ?? '…', strong: true }]}
        codeItems={[`NAICS Code: ${category?.naics ?? '--'}`, `UNSPSC Code: ${category?.unspc ?? '--'}`]}
        right={
          <>
            <button onClick={() => go(prev)} disabled={!prev} className="flex items-center gap-1 text-sm font-medium hover:opacity-80 disabled:opacity-40">← Previous</button>
            <button onClick={() => go(next)} className="flex items-center gap-1 text-sm font-medium hover:opacity-80">Next →</button>
          </>
        }
      />

      <div className="mx-auto flex max-w-[1600px] gap-6 px-6 py-8">
        {/* 左侧 TOC 导轨 */}
        <aside className="relative w-[76px] shrink-0">
          <div className="sticky top-24 rounded-2xl border border-line bg-white py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <button onClick={() => setTocOpen(!tocOpen)} className="flex w-full justify-center py-2 text-muted hover:text-ink" aria-label="Toggle contents">
              {tocOpen ? <ChevronRight className="size-5" /> : <ChevronsRight className="size-5" />}
            </button>
            <Divider />
            <div className="mt-3 flex flex-col items-center gap-2">
              {SECTIONS.map((s) => (
                <button key={s.id} onClick={() => jump(s.id)} title={s.label} className={cn('flex size-12 items-center justify-center rounded-xl text-ink hover:bg-slate-100', s.id === 'benchmarking' && 'bg-slate-100')}>
                  <s.icon className="size-5" />
                </button>
              ))}
            </div>
          </div>
          {tocOpen && (
            <div className="absolute left-[88px] top-0 z-20 w-[300px] rounded-2xl border border-line bg-white shadow-[0_12px_32px_rgba(15,23,42,0.14)]">
              <div className="flex items-center justify-between border-b border-line px-6 py-5">
                <span className="text-lg font-medium">Table of Contents</span>
                <button onClick={() => setTocOpen(false)} aria-label="Collapse"><ChevronsRight className="size-5 rotate-180" /></button>
              </div>
              <div className="p-3">
                {SECTIONS.filter((s) => s.id !== 'overview').map((s) => (
                  <button key={s.id} onClick={() => jump(s.id)} className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-base hover:bg-slate-50">
                    <s.icon className="size-5 text-brand" /> {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* 主内容 */}
        <div className="min-w-0 flex-1 space-y-8">
          {/* 概览：健康分 + 播客 + 变化 */}
          <Card id="overview" className="scroll-mt-24">
            <div className="grid gap-8 p-5 lg:grid-cols-[1fr_1.1fr]">
              <div className="rounded-xl border border-slate-200 p-6">
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl font-semibold tracking-tight">Category Health Score</h2>
                  <CircleHelp className="size-4 text-muted" />
                </div>
                <div className="mt-2 flex justify-center">
                <div className="relative mt-8">
                  <div className="absolute -top-7 left-1/2 -translate-x-1/2"><Pill tone="amber" className="text-sm">{category?.health_label ?? 'Good'}</Pill></div>
                    <Gauge value={category?.health_score ?? 0} />
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-center gap-6 text-sm">
                  <span className="flex items-center gap-1 text-emerald-600"><TrendingUp className="size-4" /> <b>{category?.mom_delta}</b> points <span className="text-muted">vs last month</span></span>
                  <span className="flex items-center gap-1 text-rose-600"><TrendingDown className="size-4" /> <b>{Math.abs(category?.yoy_delta ?? 0)}</b> points <span className="text-muted">vs last year</span></span>
                </div>
                <div className="mt-5">
                  <div className="mb-1 font-semibold">Health Factors</div>
                  <HBar label="Availability" value={category?.health.availability ?? 0} />
                  <HBar label="Price" value={category?.health.price ?? 0} />
                  <HBar label="Competition" value={category?.health.competition ?? 0} />
                  <HBar label="Risk" value={category?.health.risk ?? 0} />
                  <div className="text-center"><button onClick={() => jump('mmd')} className="inline-flex items-center gap-1 text-sm font-medium text-link hover:underline">View Trend <ArrowUpRight className="size-4" /></button></div>
                </div>
              </div>

              <div>
                <div className="relative overflow-hidden rounded-xl bg-lavender p-6">
                  <div className="absolute -right-6 -top-4 h-[150%] w-[38%]">
                    <svg viewBox="0 0 120 220" className="h-full w-full" preserveAspectRatio="none">
                      <path d="M40 0 C 60 40, 100 60, 120 70 L120 0 Z" fill="#c026d3" />
                      <path d="M20 70 C 60 90, 100 100, 120 110" stroke="#1e1035" strokeWidth="3" fill="none" />
                      <path d="M30 120 C 60 140, 100 150, 120 160" stroke="#1e1035" strokeWidth="3" fill="none" />
                      <path d="M35 170 C 60 185, 100 195, 120 200" stroke="#1e1035" strokeWidth="3" fill="none" strokeDasharray="6 6" />
                    </svg>
                  </div>
                  <div className="relative pr-32">
                    <div className="flex items-center gap-3 text-sm">
                      <span className="rounded-full bg-white px-3 py-1">{category?.podcast.month}</span>
                      <span className="text-muted">Next Release: {category?.podcast.next_release}</span>
                    </div>
                    <div className="mt-2 flex items-center gap-4">
                      <h3 className="text-3xl font-semibold tracking-tight text-ink">{category?.podcast.title}</h3>
                      <PodcastPlay />
                    </div>
                    <p className="mt-1 text-sm text-muted">{category?.name} podcast</p>
                    <div className="mt-4 flex gap-2">
                      <button className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50">Transcript</button>
                      <button className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50" aria-label="Download"><Download className="size-4" /></button>
                    </div>
                  </div>
                </div>

                <h3 className="mt-6 text-2xl font-medium tracking-tight">What has changed?</h3>
                <div className="mt-3 grid gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-line p-5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-lg font-semibold">Alerts & Advisories</h4>
                      <ViewAll />
                    </div>
                    <ul className="mt-3 space-y-4">
                      {advisories.filter((a) => a.kind === 'advisory').slice(0, 3).map((a) => (
                        <li key={a.id} className="text-sm">
                          <div className="flex gap-2"><span className="mt-1.5 size-2 shrink-0 rounded-full bg-green-500" /><span className="truncate">{a.title}</span></div>
                          <p className="ml-4 truncate text-muted">{a.summary}</p>
                          <p className="ml-4 text-muted">{daysAgo(a.published_at)} <button className="float-right font-medium text-link hover:underline">View details</button></p>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-line p-5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-lg font-semibold">News</h4>
                      <ViewAll />
                    </div>
                    <ul className="mt-3 space-y-4">
                      {advisories.filter((a) => a.kind === 'news').slice(0, 3).map((a) => (
                        <li key={a.id} className="text-sm">
                          <div className="truncate">{a.title}</div>
                          <div className="flex items-center gap-2 text-muted"><span className="text-link">{a.source}</span> · {prettyDate(a.published_at)}</div>
                          <p className="truncate text-muted">{a.summary} <button className="font-medium text-link hover:underline">View details</button></p>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* MMD */}
          <div id="mmd" className="scroll-mt-24">
            <h2 className="mb-3 flex items-center gap-2 text-2xl font-semibold tracking-tight">
              MMD <span className="text-muted"><CircleHelp className="size-4" /></span>
            </h2>
            {mmdAllowed ? (
              <Card>
                <div className="p-6 text-sm text-muted">Market Monitoring Dashboard — price index and cost driver charts appear here once data is loaded.</div>
              </Card>
            ) : (
              <Card className="flex items-center justify-between px-8 py-5">
                <h3 className="text-2xl font-semibold tracking-tight">Monitoring Dashboard</h3>
                <div className="flex items-center gap-4 text-muted">
                  <Lock className="size-5" />
                  <span>This feature is not part of your plan.</span>
                  <Button variant="outline">Contact Support</Button>
                </div>
              </Card>
            )}
          </div>

          {/* Reports */}
          <div id="reports" className="scroll-mt-24">
            <h2 className="mb-3 text-2xl font-semibold tracking-tight">Reports</h2>
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                <div className="text-sm">Displaying <b>{visibleReports.length}</b> of <b>{reports.length}</b></div>
                <SearchBox placeholder="Search reports" className="w-72" value={repQ} onChange={setRepQ} />
              </div>
              <DataTable
                defaultSort="date"
                rows={visibleReports}
                rowKey={(r) => r.id}
                columns={[
                  { key: 'name', header: 'Name', render: (r) => <span className="font-medium text-link hover:underline">{r.name}</span>, sortValue: (r) => r.name.toLowerCase() },
                  { key: 'type', header: 'Type', render: (r) => r.type, sortValue: (r) => r.type },
                  { key: 'date', header: 'Date', render: (r) => <span className="tnum">{r.report_date}</span>, sortValue: (r) => r.report_date },
                  { key: 'dl', header: '', render: () => <button className="float-right flex items-center gap-1 text-sm font-medium text-link hover:underline">Download <Download className="size-4" /></button> },
                ]}
              />
            </Card>
          </div>

          {/* Tools */}
          <div id="tools" className="scroll-mt-24">
            <h2 className="mb-3 text-2xl font-semibold tracking-tight">Tools</h2>
            <Card className="p-8">
              <p className="max-w-3xl text-muted">The tools below help deepen your understanding and provide valuable insights into procurement intelligence.</p>
              <div className="mt-6 grid gap-5 md:grid-cols-3">
                <ToolCard
                  title="RFx Questionnaire"
                  desc="Generate an RFP for this category, send it to suppliers, collect answers and score them against the 5 key procurement criteria."
                  to={`/category-watch/${slug}/rfp`}
                  icon={<FileText className="size-5" />}
                />
                <ToolCard title="Should-Cost Model" desc="Break a product down into raw material, conversion and logistics cost drivers." locked icon={<Boxes className="size-5" />} />
                <ToolCard title="Price Forecast" desc="12-month price outlook built from commodity indices and market drivers." locked icon={<TrendingUp className="size-5" />} />
              </div>
            </Card>
          </div>

          {/* Benchmarking */}
          <div id="benchmarking" className="scroll-mt-24">
            <Card>
              <div className="flex items-center justify-between px-6 py-5">
                <div>
                  <h2 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">Benchmarks <CircleHelp className="size-4 text-muted" /></h2>
                  <p className="mt-1 max-w-4xl text-muted">Explore key metrics evaluated with intuitive scores out of 10, covering aspects like Cost Mitigation and Risk Mitigation to gain clearer insights into your procurement processes.</p>
                </div>
              </div>
              <Divider />
              <div className="grid gap-6 p-6 lg:grid-cols-3">
                <BenchGroupCard category={category} group="Cost Optimization" to={`/category-watch/${slug}/benchmark/cost-optimization`} />
                <BenchGroupCard category={category} group="Risk Mitigation" to={`/category-watch/${slug}/benchmark/risk-mitigation`} locked={!riskAllowed} />
                <BenchGroupCard category={category} group="Category Strategy & Flexibility" to={`/category-watch/${slug}/benchmark/strategy-flexibility`} />
              </div>
            </Card>
          </div>

          {/* My Suppliers */}
          <div id="suppliers" className="scroll-mt-24">
            <Card>
              <div className="px-6 py-5">
                <h2 className="text-2xl font-semibold tracking-tight">My Suppliers</h2>
                <p className="mt-1 text-muted">These suppliers are the source for this category.</p>
              </div>
              <div className="mx-6 mb-6 rounded-xl border border-line">
                <EmptyState title="0 Suppliers Added" />
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}

function daysAgo(iso: string) {
  const d = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000))
  return d === 0 ? 'today' : d === 1 ? '1 day ago' : `${d} days ago`
}

function PodcastPlay() {
  const [playing, setPlaying] = useState(false)
  return (
    <button onClick={() => setPlaying(!playing)} aria-label="Play podcast" className="text-ink hover:opacity-80">
      {playing ? (
        <svg viewBox="0 0 24 24" className="size-8 fill-current"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" className="size-8 fill-current"><path d="M7 4l13 8-13 8z" /></svg>
      )}
    </button>
  )
}

function ToolCard({ title, desc, to, locked, icon }: { title: string; desc: string; to?: string; locked?: boolean; icon: React.ReactNode }) {
  return (
    <div className={cn('flex flex-col rounded-xl border p-5', locked ? 'border-line bg-slate-50' : 'border-line bg-white hover:border-brand-border hover:shadow-md', 'transition-shadow')}>
      <span className={cn('flex size-10 items-center justify-center rounded-lg', locked ? 'bg-slate-100 text-muted' : 'bg-brand-soft text-brand')}>{icon}</span>
      <h3 className="mt-4 text-lg font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-muted">{desc}</p>
      <div className="mt-auto pt-4">
        {locked ? (
          <span className="inline-flex items-center gap-1 text-sm text-muted"><Lock className="size-4" /> Not part of your plan</span>
        ) : (
          <Link to={to!} className="inline-flex items-center gap-1 text-sm font-medium text-link hover:underline">Open <ChevronRight className="size-4" /></Link>
        )}
      </div>
    </div>
  )
}

function BenchGroupCard({ category, group, to, locked }: { category?: CategoryRow | null; group: string; to: string; locked?: boolean }) {
  return (
    <div className="rounded-xl border border-slate-200 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <h3 className="text-lg">{group}</h3>
      <p className="mt-2 min-h-10 text-sm text-muted">
        {locked ? "You don't have the required permissions with your current plan" : 'Finish building this benchmark to see where you rank.'}
      </p>
      <Link to={locked ? '#' : to} onClick={(e) => locked && e.preventDefault()} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-ink hover:opacity-80">
        Build this benchmark <ArrowRightIcon />
      </Link>
    </div>
  )
}
function ArrowRightIcon() {
  return <ChevronRight className="size-4" />
}
