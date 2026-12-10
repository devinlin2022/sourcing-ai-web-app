import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Download,
  EllipsisVertical,
  ExternalLink,
  Filter,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  Clock,
  Sparkles,
  TriangleAlert,
} from 'lucide-react'
import { useDiscovery, useRiskOverview, useShortlist, useSuppliers, useAddToShortlist, useCategories, useUi } from '@/data/hooks'
import { useSpendData } from '@/data/spendHooks'
import { SpendDiscoveryInsights } from '@/features/spend-data/SpendDiscoveryInsights'
import type { DiscoveryRequest, RiskBucket, Supplier } from '@/data/types'
import { cn, money } from '@/shared/lib'
import { Button, Card, Chip, DataTable, EmptyState, Momentum, SearchBox, SelectBox, Stepper, type Col } from '@/shared/ui'
import { ModuleBar } from '@/shared/ModuleBar'

export const SUPPLIER_MODULE_ICON = <Boxes className="size-6" />

/* 模块内的两个子模块 tab */
export function SupplierTabs({ active }: { active: 'risk' | 'discovery' }) {
  return (
    <div className="ml-2 flex h-14 items-center">
      <Link to="/supplier-watch" className={cn('rounded-lg px-4 py-2 text-sm font-medium', active === 'risk' ? 'bg-brand-soft text-brand' : 'text-ink hover:bg-slate-100')}>
        Supplier Risk Monitoring
      </Link>
      <Link to="/supplier-watch/discovery" className={cn('rounded-lg px-4 py-2 text-sm font-medium', active === 'discovery' ? 'bg-brand-soft text-brand' : 'text-ink hover:bg-slate-100')}>
        Supplier Discovery
      </Link>
    </div>
  )
}

/* =============================== 风险监控 =============================== */
const LEVELS: { key: keyof RiskBucket; label: string; color: string }[] = [
  { key: 'high', label: 'High', color: '#ef4444' },
  { key: 'med_high', label: 'Med High', color: '#f97316' },
  { key: 'med', label: 'Med', color: '#eab308' },
  { key: 'low', label: 'Low', color: '#22c55e' },
  { key: 'unrated', label: 'No Rating', color: '#94a3b8' },
]

export function RiskBars({ bucket }: { bucket: RiskBucket }) {
  const max = Math.max(1, ...LEVELS.map((l) => bucket[l.key]))
  return (
    <div className="flex flex-1 items-end justify-around gap-3 px-4 pt-6">
      {LEVELS.map((l) => {
        const h = 48 + (bucket[l.key] / max) * 80
        return (
          <div key={l.key} className="flex w-24 flex-col items-center">
            <div className="flex w-full flex-col items-center justify-end rounded-t-lg border border-b-0 border-line bg-white" style={{ height: 120, borderTop: `4px solid ${l.color}`, borderBottom: 'none' }}>
              <div className="w-full rounded-t" style={{ height: h, background: 'linear-gradient(to top, rgba(226,232,240,0.0), rgba(226,232,240,0.9))' }} />
            </div>
            <div className="w-full border border-t-0 border-line py-3 text-center">
              <div className="text-sm">{l.label}</div>
              <div className="tnum text-3xl font-medium">{bucket[l.key]}</div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function SupplierWatch() {
  const { data: overview } = useRiskOverview()
  const { data: suppliers = [] } = useSuppliers()
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(10)
  const [factor, setFactor] = useState(0)
  const [followedOnly, setFollowedOnly] = useState(true)

  const scoped = followedOnly ? suppliers.filter((s) => s.followed) : suppliers
  const filtered = scoped.filter((s) => s.name.toLowerCase().includes(q.toLowerCase()) || s.duns.includes(q))
  const rows = filtered.slice(0, limit)
  const factors = overview?.factors ?? []
  const currentFactor = factors[factor]

  const cols: Col<Supplier>[] = [
    {
      key: 'name',
      header: 'Supplier',
      render: (s) => (
        <div className="flex items-center gap-2">
          <Link to={`/supplier-watch/suppliers/${s.id}`} className="font-medium text-link hover:underline">{s.name}</Link>
          {s.is_sample && <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-800">Sample</span>}
        </div>
      ),
      sortValue: (s) => s.name.toLowerCase(),
    },
    { key: 'duns', header: 'DUNS', render: (s) => <span className="tnum">{s.duns}</span>, sortValue: (s) => s.duns },
    { key: 'category', header: 'Category', render: (s) => s.category },
    { key: 'location', header: 'Location', render: (s) => <span className="flex items-start gap-1.5"><MapPin className="mt-0.5 size-4 shrink-0 text-muted" />{s.location}</span> },
    { key: 'spend', header: 'Spend', render: (s) => <span className="tnum">{money(s.spend)}</span>, sortValue: (s) => s.spend },
    {
      key: 'srs',
      header: 'SRS',
      render: (s) => {
        const tone = { high: 'border-red-200 bg-red-50 text-red-700', med_high: 'border-orange-200 bg-orange-50 text-orange-700', med: 'border-yellow-200 bg-yellow-50 text-yellow-700', low: 'border-green-200 bg-green-50 text-green-700', unrated: 'border-slate-200 bg-slate-100 text-slate-500' }[s.risk_level]
        return <span className={cn('tnum inline-flex min-w-14 justify-center rounded-lg border px-2 py-0.5 text-sm font-medium', tone)}>{s.srs ?? '--'}</span>
      },
      sortValue: (s) => s.srs ?? -1,
    },
    { key: 'attr', header: 'Attribute', render: (s) => (s.attributes.length ? <div className="text-sm">{s.attributes.map((a, i) => <div key={i} className={cn(i > 0 && 'text-link')}>{a}</div>)}</div> : <span className="text-muted">--</span>) },
    { key: 'updated', header: 'Last update', render: (s) => <span className="tnum whitespace-nowrap">{s.updated_at}</span>, sortValue: (s) => s.updated_at },
    { key: 'more', header: '', render: () => <div className="flex justify-end"><button className="text-muted hover:text-ink"><EllipsisVertical className="size-4" /></button></div>, width: '48px' },
  ]

  return (
    <div>
      <ModuleBar
        icon={SUPPLIER_MODULE_ICON}
        module="Supplier Watch"
        right={<Button variant="soft" className="pointer-events-none"><Plus className="size-4" /> Add Supplier</Button>}
      />
      <div className="border-b border-line bg-white px-6"><SupplierTabs active="risk" /></div>

      <div className="mx-auto max-w-[1500px] px-6 py-8">
        <Card className="p-6">
          <div className="flex items-start justify-between">
            <h1 className="text-3xl font-semibold tracking-tight">Supplier Risk Overview</h1>
            <div className="text-right">
              <Button variant="outline"><Download className="size-4" /> Download</Button>
              <div className="mt-3 text-sm text-muted">Last updated {overview?.last_updated ?? '--'}</div>
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-line p-4">
              <div className="flex items-center gap-2 text-lg"><span>Suppliers by Risk Level</span><CircleHelp className="size-4 text-muted" /></div>
              <RiskBars bucket={overview?.by_level ?? { high: 0, med_high: 0, med: 0, low: 0, unrated: 0 }} />
              <div className="mx-4 mt-4 flex items-center gap-3 text-xs text-muted">
                <span>High Risk</span><span className="h-0.5 flex-1 bg-gradient-to-r from-red-400 via-orange-300 to-green-400" /><span>Low Risk</span>
                <span className="h-8 w-px bg-line" /><span>No Rating</span>
              </div>
              <div className="mt-3 text-center text-sm"><b>{overview?.supplier_count ?? 0}</b> Suppliers</div>
            </div>

            <div className="rounded-xl border border-line p-4">
              <div className="flex items-center gap-2 text-lg"><span>Suppliers by Risk Factor</span><CircleHelp className="size-4 text-muted" /></div>
              <RiskBars bucket={currentFactor?.bucket ?? { high: 0, med_high: 0, med: 0, low: 0, unrated: 0 }} />
              <div className="mx-4 mt-4 flex items-center gap-3 text-xs text-muted">
                <span>High Risk</span><span className="h-0.5 flex-1 bg-gradient-to-r from-red-400 via-orange-300 to-green-400" /><span>Low Risk</span>
                <span className="h-8 w-px bg-line" /><span>No Rating</span>
              </div>
              <div className="mt-3 flex items-center justify-center gap-3">
                <button onClick={() => setFactor((f) => (f - 1 + factors.length) % Math.max(1, factors.length))} className="text-muted hover:text-ink"><ChevronLeft className="size-4" /></button>
                <div className="flex gap-1.5">
                  {factors.map((f, i) => (
                    <button key={f.id} onClick={() => setFactor(i)} className={cn('size-3.5 rounded-full', i === factor ? 'bg-brand' : 'bg-slate-300 hover:bg-slate-400')} aria-label={f.name} />
                  ))}
                </div>
                <button onClick={() => setFactor((f) => (f + 1) % Math.max(1, factors.length))} className="text-muted hover:text-ink"><ChevronRight className="size-4" /></button>
              </div>
              <div className="mt-1 text-center text-sm font-medium">{currentFactor?.name ?? 'Events'}</div>
            </div>
          </div>

          {/* 过滤区 */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm">Displaying <b>{rows.length}</b> of <b>{filtered.length}</b></div>
            <div className="flex items-center gap-3">
              <button className="flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm shadow-[0_1px_2px_rgba(15,23,42,0.04)]"><Filter className="size-4" /> Filter(1) <ChevronDown className="size-4" /></button>
              <SearchBox value={q} onChange={setQ} placeholder="Search name or DUNS#" className="w-80" />
            </div>
          </div>
          <div className="mt-4 text-sm font-medium">All Other Filters</div>
          <div className="mt-2 rounded-lg bg-slate-100 p-3">
            <button onClick={() => setFollowedOnly(!followedOnly)} className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-1.5 text-sm hover:bg-slate-50">
              Supplier Type : {followedOnly ? 'Followed Suppliers' : 'All Suppliers'} <span className="text-muted">×</span>
            </button>
          </div>
          <div className="mt-4 overflow-hidden rounded-lg border border-line">
            <DataTable columns={cols} rows={rows} rowKey={(s) => s.id} />
            {limit < filtered.length && (
              <button onClick={() => setLimit((l) => l + 10)} className="flex w-full items-center justify-center gap-1 py-3 text-sm font-medium text-link hover:underline">Load More <ChevronDown className="size-4" /></button>
            )}
          </div>
          <h2 className="mt-8 text-2xl font-semibold tracking-tight">Tools</h2>
        </Card>
      </div>
    </div>
  )
}

/* =============================== Discovery 向导 =============================== */
const COUNTRIES = ['Brazil', 'United States', 'Argentina', 'Canada', 'Mexico', 'France', 'Germany', 'Netherlands', 'Spain', 'Italy', 'China', 'India', 'Vietnam', 'Australia', 'South Africa']
const COMPANY_TYPES = ['Manufacturer', 'Distributor', 'Trader', 'Processor', 'Service provider']

function keywordsFor(product: string) {
  const p = product.trim().toLowerCase()
  const base: Record<string, string[]> = {
    corn: ['corn seeds', 'corn starch', 'sweet corn', 'corn oil', 'corn syrup', 'popcorn', 'corn flour', 'Corn', 'cornmeal'],
    glycerin: ['crude glycerin', 'refined glycerin', 'glycerol', 'vegetable glycerin', 'USP glycerin', 'bio-based glycerin', 'Glycerin', 'glycerine'],
  }
  return base[p] ?? [p, `${p} supplier`, `${p} manufacturer`, `${p} exporter`, `${p} wholesale`, `${p} powder`, `${p} grade`, p]
}

export function DiscoveryWizard() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { setDiscovery } = useUi()
  const run = useDiscovery()
  const [step, setStep] = useState(0)
  const [product, setProduct] = useState(params.get('q') ?? '')
  const [companyType, setCompanyType] = useState('')
  const [countries, setCountries] = useState<string[]>([])
  const [keywords, setKeywords] = useState<string[]>([])
  const [custom, setCustom] = useState('')
  const suggested = useMemo(() => keywordsFor(product), [product])

  const est = keywords.length ? 3 : 15
  const canNext = step === 0 ? product.trim().length > 0 : step === 1 ? Boolean(companyType) : step === 2 ? countries.length > 0 : keywords.length > 0

  const submit = () => {
    if (!canNext) return
    const req: DiscoveryRequest = { product_type: product.trim(), company_type: companyType, countries, keywords }
    run.mutate(req, {
      onSuccess: (res) => {
        setDiscovery({ req, results: res.results, minutes: res.minutes, provider: res.provider })
        navigate('/supplier-watch/discovery/results')
      },
    })
  }

  const reset = () => {
    setStep(0); setProduct(''); setCompanyType(''); setCountries([]); setKeywords([]); setCustom('')
  }

  return (
    <div>
      <ModuleBar icon={SUPPLIER_MODULE_ICON} module="Supplier Watch" crumbs={[{ label: 'Supplier Discovery' }, { label: 'Search', strong: true }]} right={<Button variant="soft">View Shortlist</Button>} />
      <div className="mx-auto max-w-[1500px] px-6 py-10">
        <div className="mb-4 flex items-center gap-2 text-sm text-muted"><Sparkles className="size-4 text-brand" /> AI-assisted supplier discovery <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand">OpenAI-compatible</span></div>
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex-1"><Stepper steps={['Product Type', 'Company Type', 'Country', 'Keywords']} current={step} /></div>
          <div className="flex items-center gap-2 rounded-xl border border-line bg-white px-5 py-3 text-xl"><Clock className="size-5 text-muted" /> Estimated Time – <span className="text-brand">{est} mins</span></div>
        </div>

        <Card className="mt-8">
          <div className="flex justify-end px-6 pt-6">
            <button onClick={reset} className="flex items-center gap-2 rounded-lg bg-brand-soft px-4 py-2 text-sm font-medium text-brand hover:bg-brand-border"><RotateCcw className="size-4" /> Reset</button>
          </div>

          <div className="mx-auto max-w-3xl px-6 py-8">
            <h2 className="text-center text-2xl">{step === 0 ? 'What are you looking for?' : step === 1 ? "Select the type of company you're seeking." : step === 2 ? 'What country would you like to explore?' : 'Manage Keywords'}</h2>
            <div className="mt-6">
              {step === 0 && (
                <div>
                  <label className="block text-center text-base">Enter product type or category with details like specialization or functionality <CircleHelp className="inline size-4 text-muted" /></label>
                  <input value={product} onChange={(e) => setProduct(e.target.value)} maxLength={100} className="mt-4 h-11 w-full rounded-lg border border-line px-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none focus:border-brand" />
                  <div className="mt-1 flex justify-between text-sm text-muted"><span>Max 100 characters</span><span className="tnum">{product.length}/100</span></div>
                </div>
              )}
              {step === 1 && (
                <div>
                  <label className="block text-center text-base">Select the type of company you're seeking.</label>
                  <div className="mt-4"><SelectBox value={companyType} onChange={setCompanyType} options={COMPANY_TYPES} allowClear /></div>
                </div>
              )}
              {step === 2 && (
                <div>
                  <label className="block text-center text-base">What country would you like to explore?</label>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {COUNTRIES.map((c) => (
                      <Chip key={c} active={countries.includes(c)} onClick={() => setCountries((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : cs.length < 5 ? [...cs, c] : cs))}>{c}</Chip>
                    ))}
                  </div>
                  <p className="mt-3 text-center text-sm text-muted">You can select up to 5 Countries. {countries.length > 0 && `Selected: ${countries.join(', ')}`}</p>
                </div>
              )}
              {step === 3 && (
                <div>
                  <label className="block text-center text-base">Keywords help deliver more accurate results. Select 3–5 for best accuracy (at least one required). Add your own if the recommendations don't fit your context.</label>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {suggested.map((k) => (
                      <Chip key={k} active={keywords.includes(k)} onClick={() => setKeywords((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]))}>{k}</Chip>
                    ))}
                  </div>
                  <div className="mx-auto mt-4 flex max-w-md gap-2">
                    <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Add keyword" className="h-10 flex-1 rounded-lg border border-line px-3 outline-none focus:border-brand" />
                    <Button variant="soft" onClick={() => { if (custom.trim()) { setKeywords((ks) => [...ks, custom.trim()]); setCustom('') } }}><Plus className="size-4" /> Add Keyword</Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mx-6 border-t border-line" />
          {run.isError && <div role="alert" className="mx-6 mt-5 flex items-start gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"><TriangleAlert className="mt-0.5 size-4 shrink-0" /><span>{run.error.message}</span></div>}
          <div className="flex items-center justify-center gap-3 py-6">
            <Button variant="ghost" onClick={() => navigate('/supplier-watch')}>Cancel</Button>
            <Button onClick={() => (step < 3 ? setStep(step + 1) : submit())} disabled={!canNext || run.isPending}>
              {run.isPending ? 'Searching…' : step < 3 ? 'Continue' : 'Search'} <ChevronRight className="size-4" />
            </Button>
          </div>
        </Card>
        <SpendDiscoveryInsights product={product} />
      </div>
    </div>
  )
}

/* =============================== Discovery 结果 =============================== */
export function DiscoveryResults() {
  const { discovery } = useUi()
  const add = useAddToShortlist()
  const { data: shortlist = [] } = useShortlist()
  const { data: categories = [] } = useCategories()
  const { data: spendRows = [] } = useSpendData()
  const [view, setView] = useState<'list' | 'mosaic' | 'map'>('list')
  const [showDetails, setShowDetails] = useState(true)
  if (!discovery) {
    return (
      <div>
        <ModuleBar icon={SUPPLIER_MODULE_ICON} module="Supplier Watch" crumbs={[{ label: 'Supplier Discovery' }, { label: 'Search', strong: true }]} />
        <div className="mx-auto max-w-[1500px] px-6 py-10"><Card className="p-10 text-center text-muted">No search yet. <Link to="/supplier-watch/discovery" className="text-link hover:underline">Start a new search</Link></Card></div>
      </div>
    )
  }
  const { req, results, minutes, provider } = discovery
  const inList = new Set(shortlist.map((s) => s.supplier_id))
  const category = categories.find((item) => item.name.toLowerCase() === req.product_type.toLowerCase() || item.slug === req.product_type.toLowerCase().replace(/\s+/g, '-'))

  return (
    <div>
      <ModuleBar icon={SUPPLIER_MODULE_ICON} module="Supplier Watch" crumbs={[{ label: 'Supplier Discovery' }, { label: req.product_type, strong: true }]} right={<Link to="/supplier-watch/shortlist"><Button variant="soft">View Shortlist</Button></Link>} />
      <div className="mx-auto max-w-[1050px] px-6 py-12">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Supplier Discovery</h1>
            <div className="mt-3 flex items-center gap-2 text-xs text-muted"><Sparkles className="size-4 text-brand" /> {provider === 'siliconflow' ? 'Generated by SiliconFlow · unverified candidates' : provider === 'openai-compatible' ? 'Generated by your configured AI provider · unverified candidates' : provider === 'demo' ? 'Demo sample dataset · locally matched' : 'Database fallback · AI was unavailable'}</div>
          </div>
          <div className="flex gap-3">
            <Link to="/supplier-watch/discovery"><Button variant="outline">New Search</Button></Link>
            <Button variant="outline">Back to saved searches</Button>
          </div>
        </div>

        <Card className="mt-10 p-8">
          <h2 className="text-2xl font-semibold">Results for <span className="text-link">{req.product_type}</span> in {req.countries.map((c) => <span key={c} className="text-link">{c} </span>)}</h2>
          <p className="mt-3 text-sm text-muted">{minutes > 0 ? `Ready in about ${minutes} mins · ` : ''}{results.length} supplier{results.length === 1 ? '' : 's'}</p>
          {provider === 'database-fallback' && <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900"><TriangleAlert className="mt-0.5 size-4 shrink-0" />The AI service was unavailable. These are keyword matches from your supplier database, not AI-generated results.</div>}
          {(provider === 'siliconflow' || provider === 'openai-compatible') && <div className="mt-3 rounded-lg bg-violet-50 px-4 py-3 text-sm text-violet-900">AI candidates are research leads. Verify company identity, capabilities and compliance before engagement; no DUNS, revenue or risk score has been invented.</div>}
          <div className="mt-3 rounded-lg bg-slate-100 p-4">
            <div className="flex items-center justify-between text-sm text-muted">Keyword Search Details <button onClick={() => setShowDetails(!showDetails)} className="hover:text-ink"><ChevronDown className={cn('size-4 transition-transform', showDetails && 'rotate-180')} /></button></div>
            {showDetails && <div className="mt-3 flex flex-wrap gap-2">{req.keywords.map((k) => <span key={k} className="rounded-md bg-white px-3 py-1 text-sm shadow-[0_1px_2px_rgba(15,23,42,0.06)]">{k}</span>)}</div>}
          </div>

          <div className="mt-6 flex items-center gap-1 border-b border-line pb-3">
            {([['list', 'Your Search Results'], ['mosaic', 'Topic Mosaic'], ['map', 'Feature Map']] as const).map(([k, l]) => (
              <button key={k} onClick={() => setView(k)} className={cn('flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm', view === k ? 'bg-brand-soft text-brand' : 'text-ink hover:bg-slate-100')}>
                {k === 'list' ? <ListIcon /> : k === 'mosaic' ? <MosaicIcon /> : <MapIcon />} {l}
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between text-sm">
            <span>Displaying <b>{results.length}</b> of <b>{results.length}</b></span>
            <button className="flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3"><Filter className="size-4" /> Filters (1) <ChevronDown className="size-4" /></button>
          </div>
          <div className="mt-3 flex items-center gap-4 text-sm">
            <span className="rounded-full border border-line bg-slate-50 px-3 py-0.5">Operating Locations (1) <ChevronDown className="inline size-3" /></span>
            <button className="flex items-center gap-1 text-link hover:underline">Clear Filters <RotateCcw className="size-3.5" /></button>
          </div>

          <div className="mt-4 space-y-4">
            {results.length === 0 && <div className="rounded-xl border border-dashed border-line bg-slate-50 px-6 py-10 text-center"><h3 className="font-semibold">No matching suppliers found</h3><p className="mt-2 text-sm text-muted">Try a broader material name, fewer keyword constraints, or an additional operating country.</p><Link to="/supplier-watch/discovery" className="mt-4 inline-block font-medium text-link hover:underline">Adjust search</Link></div>}
            {results.map((s) => {
              const incumbent = spendRows.filter((r) => (r.vendor_name ?? '').trim().toLowerCase() === s.name.trim().toLowerCase())
              const incumbentDivisions = new Set(incumbent.map((r) => r.division).filter(Boolean))
              const incumbentRisk = incumbent.some((r) => ['h', 'hh', 'high', 'med_high'].includes((r.risk_level ?? '').toLowerCase()))
              return (
              <div key={s.id} className="overflow-hidden rounded-xl border border-violet-500">
                <div className="flex items-center justify-between border-b border-line bg-white px-5 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex size-6 items-center justify-center text-muted"><Search className="size-4" /></span>
                    <span className="text-lg font-bold">{s.name}</span>
                    {incumbent.length > 0 && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Incumbent · {incumbentDivisions.size || 1} division{incumbentDivisions.size === 1 ? '' : 's'}</span>}
                    {incumbentRisk && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">Elevated internal risk</span>}
                    {(s.source === 'siliconflow' || s.source === 'openai-compatible') && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">AI · Unverified</span>}
                    {s.website && <a className="flex items-center gap-1 text-sm text-link hover:underline" href={`https://${s.website}`} target="_blank" rel="noreferrer">{s.website} <ExternalLink className="size-3.5" /></a>}
                  </div>
                  <button onClick={() => add.mutate({ supplierId: s.id, categoryId: category?.id ?? null })} disabled={inList.has(s.id)} className={cn('flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm', inList.has(s.id) ? 'bg-emerald-50 text-emerald-700' : 'bg-brand-soft text-brand hover:bg-brand-border')}>
                    {inList.has(s.id) ? 'Added to shortlist' : 'Add to shortlist'} {!inList.has(s.id) && <Plus className="size-4" />}
                  </button>
                </div>
                <div className="grid gap-6 bg-white px-5 py-4 md:grid-cols-[180px_1.5fr_1fr_1fr_1.2fr]">
                  <div>
                    <div className="flex items-center gap-1 text-xs text-muted">Momentum Score <CircleHelp className="size-3" /></div>
                    <div className="mt-2"><Momentum value={s.momentum} /></div>
                  </div>
                  <div>
                    <div className="text-xs text-muted">Company Description</div>
                    <p className="mt-1 line-clamp-2 text-sm">{s.description || 'No description available.'}</p>
                    {incumbent.length > 0 && <p className="mt-2 text-xs text-emerald-700">Present in {incumbent.length} uploaded plant record{incumbent.length === 1 ? '' : 's'} across {new Set(incumbent.map((r) => r.material_id)).size} material{new Set(incumbent.map((r) => r.material_id)).size === 1 ? '' : 's'}.</p>}
                    <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                      <div><div className="text-xs text-muted">Year Founded</div>{s.year_founded ?? '-'}</div>
                      <div><div className="text-xs text-muted">Employees</div>{s.employees ?? '-'}</div>
                    </div>
                  </div>
                  <div><div className="text-xs text-muted">Revenue</div><div className="text-sm">{s.revenue ?? '-'}</div></div>
                  <div><div className="text-xs text-muted">HQ Location</div><div className="text-sm">{s.hq ?? '-'}</div></div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div><div className="text-xs text-muted">Diversity</div>{s.diversity ?? '-'}</div>
                    <div><div className="text-xs text-muted">Operating Locations</div>{s.locations.slice(0, 2).map((l) => <div key={l}>{l}</div>)}{s.locations.length > 2 && <div className="text-link">+ {s.locations.length - 2} More</div>}</div>
                    <div className="col-span-2"><div className="text-xs text-muted">NAICS</div>{s.naics.slice(0, 2).map((n) => <div key={n.code} className="tnum">{n.code} {n.name}</div>)}{s.naics.length > 2 && <div className="text-link">+ {s.naics.length - 2} More</div>}</div>
                  </div>
                </div>
              </div>
              )
            })}
            {view !== 'list' && <p className="text-sm text-muted italic">{view === 'mosaic' ? 'Topic Mosaic' : 'Feature Map'} view: {results.length} suppliers clustered by similarity — interactive map coming in version 2.</p>}
          </div>
        </Card>
      </div>
    </div>
  )
}

function ListIcon() { return <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 4h10M3 8h10M3 12h10" strokeLinecap="round" /></svg> }
function MosaicIcon() { return <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="2" y="2" width="5" height="5" rx="1" /><rect x="9" y="2" width="5" height="5" rx="1" /><rect x="2" y="9" width="5" height="5" rx="1" /><rect x="9" y="9" width="5" height="5" rx="1" /></svg> }
function MapIcon() { return <svg viewBox="0 0 16 16" className="size-4" fill="currentColor"><circle cx="4" cy="4" r="1.2" /><circle cx="12" cy="4" r="1.2" /><circle cx="8" cy="8" r="1.2" /><circle cx="4" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /></svg> }

/* =============================== Shortlist =============================== */
export function Shortlist() {
  const { data: shortlist = [] } = useShortlist()
  const { data: suppliers = [] } = useSuppliers()
  const rows = shortlist.map((s) => suppliers.find((x) => x.id === s.supplier_id)).filter(Boolean) as Supplier[]
  return (
    <div>
      <ModuleBar icon={SUPPLIER_MODULE_ICON} module="Supplier Watch" crumbs={[{ label: 'Supplier Discovery' }, { label: 'Shortlist', strong: true }]} right={<Link to="/supplier-watch/discovery"><Button>New Search</Button></Link>} />
      <div className="mx-auto max-w-[1200px] px-6 py-10">
        <Card>
          <div className="px-6 py-5"><h1 className="text-2xl font-semibold tracking-tight">Supplier shortlist</h1><p className="mt-1 text-sm text-muted">{rows.length} supplier{rows.length === 1 ? '' : 's'}</p></div>
          {rows.length === 0 ? <EmptyState title="0 Suppliers Added" subtitle="Add suppliers from Discovery results." /> : (
            <DataTable
              rows={rows}
              rowKey={(s) => s.id}
              columns={[
                { key: 'name', header: 'Supplier', render: (s) => <Link to={`/supplier-watch/suppliers/${s.id}`} className="font-medium text-link hover:underline">{s.name}</Link> },
                { key: 'cat', header: 'Category', render: (s) => s.category },
                { key: 'hq', header: 'HQ', render: (s) => s.hq ?? s.location },
                { key: 'mom', header: 'Momentum', render: (s) => s.momentum ?? '-' },
                { key: 'srs', header: 'SRS', render: (s) => s.srs ?? '-' },
              ]}
            />
          )}
        </Card>
      </div>
    </div>
  )
}
