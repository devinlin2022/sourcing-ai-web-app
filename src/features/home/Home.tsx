import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Bell, BookOpen, Boxes, CircleHelp, Lightbulb, Package, Search, Sparkles } from 'lucide-react'
import { useCategories, useProfile, useThoughtItems, useUi } from '@/data/hooks'
import { useSession } from '@/data/session'
import { Tabs } from '@/shared/ui'

type HomeTab = 'quick' | 'products' | 'news'

export function Home() {
  const { data: profile } = useProfile()
  const demo = useSession().status === 'demo'
  const navigate = useNavigate()
  const [tab, setTab] = useState<HomeTab>('quick')
  const [q, setQ] = useState('')
  const { data: categories = [] } = useCategories()

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const term = q.trim().toLowerCase()
    if (!term) return
    const hit = categories.find((c) => c.name.toLowerCase().includes(term) || c.slug.includes(term))
    if (hit) navigate(`/category-watch/${hit.slug}`)
    else navigate(`/supplier-watch/discovery?q=${encodeURIComponent(q.trim())}`)
  }

  return (
    <div>
      <section className="hero-bg -mt-16 px-6 pb-28 pt-16 md:px-16">
        <div className="mx-auto max-w-[1500px]">
          <div className="pt-24">
            <h1 className="text-5xl font-light tracking-tight text-white md:text-6xl">{demo ? 'Welcome to the demo!' : `Welcome, ${profile?.full_name ?? 'there'}!`}</h1>
          </div>
          <form onSubmit={submit} className="mt-10 flex h-14 max-w-4xl items-center rounded-xl bg-white p-1.5 pl-4 shadow-[0_8px_24px_rgba(15,23,42,0.18)] ring-1 ring-violet-300">
            <Search className="size-5 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search categories, suppliers, reports..." className="h-full flex-1 bg-transparent px-3 text-base outline-none" />
            <button type="submit" className="flex h-full items-center gap-2 rounded-lg bg-accent px-6 text-base font-medium text-ink hover:bg-accent-dark">
              Search <ArrowRight className="size-5" />
            </button>
          </form>
        </div>
      </section>

      <section className="relative -mt-20 px-6 md:px-16">
        <div className="mx-auto max-w-[1500px] rounded-2xl bg-white p-6 shadow-[0_10px_40px_rgba(15,23,42,0.1)] md:p-8">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { key: 'quick', label: 'Quick Actions' },
              { key: 'products', label: 'Products' },
              { key: 'news', label: 'News & Alerts' },
            ]}
          />
          <div className="mt-6">
            {tab === 'quick' && <QuickActions />}
            {tab === 'products' && <ProductsTab />}
            {tab === 'news' && <NewsTab />}
          </div>
        </div>
      </section>
    </div>
  )
}

/* ---------- Quick Actions ---------- */
function ActionCard({ to, icon, title, art, className }: { to: string; icon: React.ReactNode; title: string; art: React.ReactNode; className?: string }) {
  return (
    <Link to={to} className={`group relative flex min-h-64 flex-col overflow-hidden rounded-xl border border-line bg-gradient-to-br from-slate-50 to-slate-100 p-6 transition-shadow hover:shadow-md ${className ?? ''}`}>
      <span className="flex size-12 items-center justify-center rounded-full bg-white text-brand shadow-[0_2px_8px_rgba(15,23,42,0.08)]">{icon}</span>
      <h3 className="mt-6 max-w-[45%] text-xl font-medium leading-snug">{title}</h3>
      <div className="pointer-events-none absolute -bottom-6 -right-6 origin-bottom-right scale-90 transition-transform group-hover:scale-95">{art}</div>
    </Link>
  )
}

function MiniSearch() {
  return (
    <div className="h-44 w-64 rounded-xl bg-white p-3 shadow-[0_8px_24px_rgba(15,23,42,0.12)]">
      <div className="flex h-8 items-center gap-2 rounded-full bg-slate-100 px-3 text-xs text-muted">
        <Search className="size-3.5" /> Search for Suppliers
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs">
        <span className="size-2 rounded-full bg-green-500" /> 128 Suppliers
      </div>
      <div className="mt-3 flex gap-3">
        <div className="h-16 w-16 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500" />
        <div className="flex-1 space-y-2 pt-1">
          <div className="h-2 w-3/4 rounded bg-slate-200" />
          <div className="h-2 w-1/2 rounded bg-slate-200" />
          <div className="h-2 w-2/3 rounded bg-slate-200" />
        </div>
      </div>
      <div className="mt-3 h-8 rounded-lg bg-white shadow-[0_4px_12px_rgba(15,23,42,0.1)]" />
    </div>
  )
}

function MiniBell() {
  return (
    <div className="h-44 w-64 rounded-xl bg-white p-3 shadow-[0_8px_24px_rgba(15,23,42,0.12)]">
      <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-2">
        <span className="flex size-6 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-rose-500"><Bell className="size-3 text-white" /></span>
        <div className="flex-1 space-y-1.5">
          <div className="h-2 w-full rounded bg-slate-300" />
          <div className="h-2 w-2/3 rounded bg-slate-200" />
        </div>
      </div>
      <div className="mt-3 space-y-2">
        <div className="h-2 w-full rounded bg-slate-200" />
        <div className="h-2 w-5/6 rounded bg-slate-200" />
        <div className="h-2 w-4/6 rounded bg-slate-200" />
        <div className="h-2 w-full rounded bg-slate-100" />
      </div>
      <div className="mt-3 flex gap-2">
        <div className="h-10 flex-1 rounded-lg bg-white shadow-[0_4px_12px_rgba(15,23,42,0.1)]" />
        <div className="h-10 w-16 rounded-lg bg-white shadow-[0_4px_12px_rgba(15,23,42,0.1)]" />
      </div>
    </div>
  )
}

function MiniAward() {
  return (
    <div className="h-44 w-56 overflow-hidden rounded-xl bg-white p-3 shadow-[0_8px_24px_rgba(15,23,42,0.12)]">
      <div className="flex h-36 items-center rounded-lg bg-gradient-to-br from-sky-300 via-indigo-300 to-orange-300 p-4">
        <div className="text-2xl font-medium leading-tight text-white drop-shadow">Procurement Awards 2025</div>
      </div>
    </div>
  )
}

function MiniHelp() {
  return (
    <div className="h-44 w-60 rounded-xl bg-white p-3 shadow-[0_8px_24px_rgba(15,23,42,0.12)]">
      <div className="flex items-center gap-2">
        <span className="flex size-6 items-center justify-center rounded-full bg-slate-200"><CircleHelp className="size-3.5 text-muted" /></span>
        <div className="h-2 w-24 rounded bg-slate-200" />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={`h-8 rounded ${i === 4 ? 'bg-gradient-to-br from-orange-300 to-rose-300' : 'bg-slate-100'}`} />
        ))}
      </div>
      <div className="mt-3 space-y-1.5">
        <div className="h-2 w-full rounded bg-slate-200" />
        <div className="h-2 w-3/4 rounded bg-slate-200" />
      </div>
    </div>
  )
}

function QuickActions() {
  const { setAbiOpen } = useUi()
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <ActionCard to="/supplier-watch/discovery" icon={<Boxes className="size-5" />} title="Find a new or alternate supplier" art={<MiniSearch />} />
      <ActionCard to="/thought-leadership" icon={<Lightbulb className="size-5" />} title="Read latest Thought Leadership" art={<MiniAward />} />
      <button onClick={() => setAbiOpen(true)} className="flex min-h-64 flex-col rounded-xl bg-gradient-to-br from-fuchsia-600 via-violet-600 to-indigo-500 p-6 text-left text-white">
        <span className="flex size-12 items-center justify-center rounded-full border border-white/40 bg-white/10"><Sparkles className="size-5" /></span>
        <span className="mt-auto text-xl font-medium">Start a conversation with Abi</span>
      </button>
      <ActionCard to="/category-watch" icon={<Bell className="size-5" />} title="Catch up on latest notifications" art={<MiniBell />} />
      <ActionCard to="/thought-leadership" icon={<CircleHelp className="size-5" />} title="Help & Documentation" art={<MiniHelp />} />
      <div className="hidden min-h-64 items-center justify-center rounded-xl border border-dashed border-line bg-slate-50 text-sm text-muted lg:flex">
        <Link to="/category-watch" className="font-medium text-link hover:underline">Go to Category Watch →</Link>
      </div>
    </div>
  )
}

function ProductsTab() {
  const items = [
    { to: '/category-watch', icon: <Boxes className="size-5" />, title: 'Category Watch', desc: 'Get visibility of market trends, cost fluctuations and evolving market dynamics to uncover opportunities and risks in your categories.' },
    { to: '/supplier-watch', icon: <Package className="size-5" />, title: 'Supplier Watch', desc: 'Discover and evaluate new or alternate suppliers while proactively monitoring and managing risks across your incumbent supply base.' },
    { to: '/thought-leadership', icon: <BookOpen className="size-5" />, title: 'Thought Leadership', desc: 'Stay up to date on latest industry news and trends.' },
  ]
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {items.map((p) => (
        <Link key={p.to} to={p.to} className="group flex flex-col rounded-xl border border-line bg-slate-50 p-6 hover:shadow-md">
          <span className="flex size-12 items-center justify-center rounded-full bg-white text-brand shadow-[0_2px_8px_rgba(15,23,42,0.08)]">{p.icon}</span>
          <h3 className="mt-6 text-xl font-medium">{p.title}</h3>
          <p className="mt-2 text-sm text-muted">{p.desc}</p>
          <span className="mt-auto pt-4 inline-flex items-center gap-1 text-sm font-medium text-link">Open <ArrowUpRight className="size-4" /></span>
        </Link>
      ))}
    </div>
  )
}

function NewsTab() {
  const { data: items = [] } = useThoughtItems()
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {items.map((t) => (
        <Link key={t.id} to="/thought-leadership" className="flex gap-4 rounded-xl border border-line p-4 hover:bg-slate-50">
          <div className="h-20 w-28 shrink-0 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-700" />
          <div>
            <h3 className="font-medium">{t.title}</h3>
            <p className="mt-1 line-clamp-2 text-sm text-muted">{t.summary}</p>
            <p className="mt-2 text-xs text-muted">{t.source} · {t.published_at}</p>
          </div>
        </Link>
      ))}
    </div>
  )
}
