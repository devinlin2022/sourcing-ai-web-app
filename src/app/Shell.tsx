import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Bell, BookOpen, ChevronDown, ChevronRight, CircleHelp, LayoutGrid, LogOut, Package, Search, Settings as SettingsIcon, TrendingDown, TriangleAlert, Upload, Boxes } from 'lucide-react'
import { useProfile, useSignOut } from '@/data/hooks'
import { exitDemo, useSession } from '@/data/session'
import { supabaseConfigured } from '@/data/supabase'
import { daysUntil, initialsOf, type Profile } from '@/data/types'
import { cn } from '@/shared/lib'
import { IconBtn } from '@/shared/ui'
import { AbiFab, AbiPanel } from './Abi'
import { Login } from './Login'
import { SpendDataModal } from '@/features/spend-data/SpendDataModal'

const PRODUCTS = [
  { to: '/category-watch', name: 'Category Watch', desc: 'Get visibility of market trends, cost fluctuations and evolving market dynamics to uncover opportunities and risks in your categories.', icon: Boxes },
  { to: '/supplier-watch', name: 'Supplier Watch', desc: 'Discover and evaluate new or alternate suppliers while proactively monitoring and managing risks across your incumbent supply base', icon: Package },
  { to: '/division-comparison', name: 'Division Comparison', desc: 'Compare suppliers across internal divisions by cost, MOQ, and lead time. Identify leader plants and savings opportunities from your spend data.', icon: TrendingDown },
  { to: '/thought-leadership', name: 'Thought Leadership', desc: 'Stay up to date on latest industry news and trends', icon: BookOpen },
]

export function Shell() {
  const { pathname } = useLocation()
  const isHome = pathname === '/'
  const { data: profile } = useProfile()
  const status = useSession().status
  const [menuOpen, setMenuOpen] = useState(false)
  const [spendOpen, setSpendOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => setMenuOpen(false), [pathname])
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  return (
    <div className="min-h-screen">
      <header className={cn('sticky top-0 z-40 flex h-16 items-center border-b px-4', isHome ? 'border-transparent bg-white/80 backdrop-blur-md' : 'border-line bg-white')}>
        {/* 应用切换 + 品牌区 */}
        <div ref={menuRef} className="relative flex items-center">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className={cn('flex h-11 w-11 items-center justify-center rounded-xl transition-colors', menuOpen ? 'bg-brand text-white' : 'bg-brand-soft text-brand hover:bg-brand-border')}
            aria-label="Products"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
          >
            <LayoutGrid className="size-5" />
          </button>
          <Link to="/" className="ml-3 flex items-baseline gap-1.5 text-2xl tracking-tight">
            <span className="font-medium">sourcing</span>
            <span className="font-light text-slate-500">ai</span>
          </Link>
          <span className="ml-3 h-7 w-px bg-slate-300" />

        {menuOpen && (
          <div className="absolute left-0 top-[52px] z-50 w-[380px] overflow-hidden rounded-xl border border-line bg-white shadow-[0_12px_32px_rgba(15,23,42,0.14)]" role="menu">
            <div className="border-b border-line px-4 py-4 text-sm font-medium">Products</div>
            <div className="p-3">
              {PRODUCTS.map((p) => (
                <NavLink key={p.to} to={p.to} onClick={() => setMenuOpen(false)} className="flex items-start gap-4 rounded-lg px-2 py-3 hover:bg-slate-50" role="menuitem">
                  <p.icon className="mt-0.5 size-6 text-brand" strokeWidth={1.6} />
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-base font-semibold">
                      {p.name}
                      <ChevronRight className="size-4 text-muted" />
                    </div>
                    <p className="mt-1 text-sm leading-snug text-muted">{p.desc}</p>
                  </div>
                </NavLink>
              ))}
            </div>
            <div className="flex items-center gap-4 border-t border-line px-4 py-3 text-sm text-muted">
              <span className="hover:text-ink">Terms of Service</span>
              <span className="h-4 w-px bg-line" />
              <span className="hover:text-ink">Privacy Policy</span>
            </div>
          </div>
        )}
        </div>

        {/* 右侧 */}
        <div className="ml-auto flex items-center gap-2">
          {status === 'demo' && <DemoBadge connected={supabaseConfigured} />}
          <button
            onClick={() => setSpendOpen(true)}
            className="flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-medium text-ink hover:bg-slate-50"
            aria-label="Upload spend data"
            title="Download templates and upload your procurement spend data"
          >
            <Upload className="size-4" />
            <span className="hidden sm:inline">Spend data</span>
          </button>
          <IconBtn aria-label="Search">
            <Search className="size-5" />
          </IconBtn>
          {status === 'signed-in' && <PlanBanner profile={profile} />}
          {profile && <UserMenu profile={profile} />}
          <span className="mx-1 h-7 w-px bg-slate-200" />
          <IconBtn aria-label="Help">
            <CircleHelp className="size-5" />
          </IconBtn>
          <IconBtn aria-label="Notifications" className="relative">
            <Bell className="size-5" />
            <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-red-500 ring-2 ring-white" />
          </IconBtn>
        </div>
      </header>

      {!supabaseConfigured && (
        <div className="bg-red-50 px-4 py-2 text-center text-sm text-red-700">
          <b>Supabase is not connected.</b> This build has no VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY, so it shows sample data and cannot sign anyone in. Add them to <code>.env.production</code> and redeploy.
        </div>
      )}

      <main>
        <Outlet />
      </main>
      <AbiFab />
      <AbiPanel />
      <SpendDataModal open={spendOpen} onClose={() => setSpendOpen(false)} />
    </div>
  )
}

function PlanBanner({ profile }: { profile?: Profile }) {
  const days = daysUntil(profile?.plan_expires_at ?? null)
  // 只有真实账户、真实到期日且不足 30 天时才提醒；Demo 和长期/无到期日套餐不占顶栏。
  if (!profile?.plan_expires_at || days === null || days >= 30) return null
  const message = days < 0 ? `Your plan expired ${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} ago.` : days === 0 ? 'Your plan expires today.' : `Your plan expires in ${days} day${days === 1 ? '' : 's'}.`
  return (
    <div className="mr-2 flex items-center gap-2 whitespace-nowrap rounded-full bg-amber-50 px-3 py-1.5 text-xs text-amber-900 ring-1 ring-amber-200" title={`Plan expiry: ${profile.plan_expires_at}`}>
      <TriangleAlert className="size-4 shrink-0 text-amber-500" />
      <span>{message}</span>
      <span className="font-medium text-amber-950">Contact your administrator</span>
    </div>
  )
}

function UserMenu({ profile }: { profile: Profile }) {
  const [open, setOpen] = useState(false)
  const signOut = useSignOut()
  const signedIn = useSession().status === 'signed-in'
  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-50" aria-label="User menu" aria-expanded={open}>
        <span className="flex size-9 items-center justify-center rounded-full bg-violet-100 text-sm font-medium text-brand">{initialsOf(profile.full_name)}</span>
        <span className="text-left leading-tight">
          <span className="block text-sm font-medium">{profile.full_name}</span>
          <span className="block text-xs text-muted">{profile.company}</span>
        </span>
        <ChevronDown className="size-4 text-muted" />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-56 rounded-xl border border-line bg-white p-2 shadow-[0_12px_32px_rgba(15,23,42,0.14)]">
          <div className="border-b border-line px-3 py-2 text-xs text-muted">{profile.email}</div>
          {signedIn && (
            <Link to="/settings" onClick={() => setOpen(false)} className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50">
              <SettingsIcon className="size-4 text-muted" /> Settings
            </Link>
          )}
          <button onClick={() => signOut.mutate()} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50">
            <LogOut className="size-4 text-muted" /> Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export function Gate() {
  // 会话优先级：已登录 → 工作区；demo 标记 → 工作区（模拟数据）；否则显示登录页
  const session = useSession()
  if (session.status === 'loading') return <Splash />
  if (session.status === 'anon') return <Login />
  return <Shell />
}

function Splash() {
  return (
    <div className="hero-bg flex min-h-screen items-center justify-center">
      <div className="rounded-2xl bg-white/90 px-8 py-6 shadow-[0_20px_60px_rgba(15,23,42,0.25)]">
        <div className="flex items-baseline gap-1.5 text-2xl tracking-tight">
          <span className="font-medium">sourcing</span>
          <span className="font-light text-slate-500">ai</span>
        </div>
        <p className="mt-2 text-sm text-muted">Checking your session…</p>
      </div>
    </div>
  )
}

function DemoBadge({ connected }: { connected: boolean }) {
  // 未连接 Supabase：红色警告（属于配置问题，必须让人一眼看到）；已连接：普通 Demo 徽标
  if (!connected) {
    return (
      <span
        className="flex h-9 items-center gap-2 rounded-full bg-red-50 px-3 text-xs font-medium text-red-700 ring-1 ring-red-200"
        title="VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are missing, so this build cannot show real data or the login page."
      >
        <TriangleAlert className="size-4" />
        Sample data · Supabase not connected
      </span>
    )
  }
  return (
    <button
      onClick={exitDemo}
      className="flex h-9 items-center gap-2 rounded-full bg-amber-50 pl-3 pr-2 text-xs font-medium text-amber-800 ring-1 ring-amber-200 transition-colors hover:bg-amber-100"
      title="You are browsing a sample workspace. Sign in to see your own data."
    >
      <span className="size-1.5 rounded-full bg-amber-500" />
      Demo · sample data
      <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-brand ring-1 ring-brand-border">Sign in</span>
    </button>
  )
}
