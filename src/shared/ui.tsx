import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpRight, ArrowDownUp, CircleHelp, Lock } from 'lucide-react'
import { cn } from './lib'
import type { RiskLevel } from '@/data/types'

/* ---------- 容器 ---------- */
export function Card({ className, children, id }: { className?: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className={cn('rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]', className)}>
      {children}
    </section>
  )
}

export function SectionHead({
  title,
  subtitle,
  info,
  right,
  className,
}: {
  title: ReactNode
  subtitle?: ReactNode
  info?: boolean
  right?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-start justify-between gap-4 px-6 py-5', className)}>
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
          {info && <CircleHelp className="size-4 text-muted" />}
        </div>
        {subtitle && <p className="mt-1 max-w-4xl text-sm text-muted">{subtitle}</p>}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  )
}

export function Divider() {
  return <div className="h-px w-full bg-line" />
}

/* ---------- 标签 / 徽章 ---------- */
export function Pill({ children, tone = 'amber', className }: { children: ReactNode; tone?: 'amber' | 'green' | 'violet' | 'gray' | 'blue' | 'rose'; className?: string }) {
  const tones = {
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
    green: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    violet: 'border-brand-border bg-brand-soft text-brand',
    gray: 'border-line bg-slate-100 text-slate-600',
    blue: 'border-sky-200 bg-sky-50 text-sky-700',
    rose: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700',
  }
  return <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium', tones[tone], className)}>{children}</span>
}

export const riskTone: Record<RiskLevel, string> = {
  high: 'border-red-200 bg-red-50 text-red-700',
  med_high: 'border-orange-200 bg-orange-50 text-orange-700',
  med: 'border-yellow-200 bg-yellow-50 text-yellow-700',
  low: 'border-green-200 bg-green-50 text-green-700',
  unrated: 'border-slate-200 bg-slate-100 text-slate-500',
}

export function SrsBadge({ srs, level }: { srs: number | null; level: RiskLevel }) {
  return (
    <span className={cn('tnum inline-flex min-w-14 justify-center rounded-lg border px-2 py-0.5 text-sm font-medium', riskTone[level])}>
      {srs ?? '--'}
    </span>
  )
}

export function SampleBadge() {
  return <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-800">Sample</span>
}

/* ---------- 按钮 ---------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'outline' | 'soft' | 'ghost' | 'accent' | 'link'
  size?: 'sm' | 'md' | 'lg'
}
export function Button({ variant = 'primary', size = 'md', className, ...props }: BtnProps) {
  const v = {
    primary: 'bg-brand text-white hover:bg-brand-dark shadow-[0_1px_2px_rgba(15,23,42,0.1)]',
    outline: 'border border-line bg-white text-ink hover:bg-slate-50 shadow-[0_1px_2px_rgba(15,23,42,0.06)]',
    soft: 'bg-brand-soft text-brand hover:bg-brand-border',
    ghost: 'text-brand hover:bg-brand-soft',
    accent: 'bg-accent text-ink hover:bg-accent-dark shadow-[0_1px_2px_rgba(15,23,42,0.1)]',
    link: 'text-link hover:underline',
  }[variant]
  const s = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-sm', lg: 'h-12 px-6 text-base' }[size]
  return <button {...props} className={cn('inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:opacity-50', v, s, className)} />
}

export function IconBtn({ className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...props} className={cn('inline-flex size-9 items-center justify-center rounded-lg text-ink transition-colors hover:bg-slate-100', className)}>
      {children}
    </button>
  )
}

/* ---------- 图表 ---------- */
export function Gauge({ value, size = 220, stroke = 18 }: { value: number; size?: number; stroke?: number }) {
  const r = size / 2 - stroke
  const len = Math.PI * r
  const pct = Math.max(0, Math.min(100, value)) / 100
  return (
    <div className="relative inline-block" style={{ width: size, height: size / 2 + stroke }}>
      <svg width={size} height={size / 2 + stroke} viewBox={`0 0 ${size} ${size / 2 + stroke}`}>
        <path
          d={`M ${stroke} ${size / 2 + stroke / 2} A ${r} ${r} 0 0 1 ${size - stroke} ${size / 2 + stroke / 2}`}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={stroke}
          strokeLinecap="round"
        />
        <path
          d={`M ${stroke} ${size / 2 + stroke / 2} A ${r} ${r} 0 0 1 ${size - stroke} ${size / 2 + stroke / 2}`}
          fill="none"
          stroke="#f59e0b"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${len * pct} ${len}`}
        />
      </svg>
      <div className="tnum absolute inset-x-0 bottom-0 text-center text-6xl font-semibold tracking-tight">{value}</div>
    </div>
  )
}

export function HBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="py-2">
      <div className="mb-2 flex items-center justify-between text-sm">
        <span>{label}</span>
        <span className="rounded-lg border border-amber-200 bg-amber-50 px-2 text-sm">{value}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-slate-500" style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

/* ---------- 表格 ---------- */
export type Col<T> = {
  key: string
  header: ReactNode
  render: (row: T) => ReactNode
  sortValue?: (row: T) => number | string
  width?: string
  align?: 'right'
}

export function DataTable<T>({ columns, rows, rowKey, defaultSort, dense }: { columns: Col<T>[]; rows: T[]; rowKey: (r: T) => string; defaultSort?: string; dense?: boolean }) {
  const { sort, setSort } = useStateSort(defaultSort)
  const sorted = [...rows]
  if (sort.key) {
    const col = columns.find((c) => c.key === sort.key)
    if (col?.sortValue) {
      sorted.sort((a, b) => {
        const av = col.sortValue!(a)
        const bv = col.sortValue!(b)
        return (av > bv ? 1 : av < bv ? -1 : 0) * (sort.dir === 'asc' ? 1 : -1)
      })
    }
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-y border-line bg-slate-50/60">
            {columns.map((c) => {
              const sortable = Boolean(c.sortValue)
              const active = sort.key === c.key
              return (
                <th key={c.key} style={{ width: c.width }} className={cn('px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted', dense ? 'py-2' : '')}>
                  {sortable ? (
                    <button onClick={() => setSort(c.key)} className={cn('inline-flex items-center gap-1 hover:text-ink', active && 'text-ink')}>
                      {c.header}
                      {active ? (sort.dir === 'asc' ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />) : <ArrowDownUp className="size-3.5 opacity-60" />}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={rowKey(r)} className="border-b border-line last:border-0 hover:bg-slate-50/60">
              {columns.map((c) => (
                <td key={c.key} className={cn('px-4 py-4 align-middle', dense && 'py-2.5', c.align === 'right' && 'text-right')}>
                  {c.render(r)}
                </td>
              ))}
            </tr>
          ))}
          {sorted.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-muted">
                No records
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

function useStateSort(defaultSort?: string) {
  const [sort, setSortState] = useState<{ key: string | null; dir: 'asc' | 'desc' }>({ key: defaultSort ?? null, dir: 'asc' })
  const setSort = (key: string) =>
    setSortState((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  return { sort, setSort }
}

/* ---------- 锁定 / 空状态 ---------- */
export function LockNotice({ text, cta, className }: { text: string; cta?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-center justify-between gap-4 rounded-2xl border border-line bg-white px-6 py-5', className)}>
      <div className="flex items-center gap-3 text-muted">
        <Lock className="size-5" />
        <span className="text-sm">{text}</span>
      </div>
      {cta}
    </div>
  )
}

export function EmptyState({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center">
      <div className="relative mb-3 h-16 w-20 rounded-md border-2 border-slate-200 bg-slate-50">
        <div className="absolute left-1/2 top-1/2 h-3 w-10 -translate-x-1/2 rounded-sm bg-slate-300" />
        <div className="absolute -right-1 -top-2 h-4 w-4 rounded-full border-2 border-slate-300 bg-white" />
      </div>
      <div className="text-sm text-slate-300">{title}</div>
      {subtitle && <div className="mt-1 text-xs text-muted">{subtitle}</div>}
    </div>
  )
}

export function ViewAll({ onClick }: { onClick?: () => void }) {
  return (
    <button onClick={onClick} className="inline-flex items-center gap-1 text-sm font-medium text-link hover:underline">
      View all <ArrowUpRight className="size-4" />
    </button>
  )
}

/* ---------- Tabs / Chips / 表单 ---------- */
export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { key: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cn('inline-flex items-center gap-1 rounded-xl border border-line bg-white p-1', className)}>
      {tabs.map((t) => (
        <button
          key={t.key}
          onClick={() => onChange(t.key)}
          className={cn('rounded-lg px-4 py-2 text-sm font-medium transition-colors', value === t.key ? 'bg-slate-100 text-ink shadow-[0_1px_2px_rgba(15,23,42,0.08)]' : 'text-muted hover:text-ink')}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function Chip({ children, active, onClick, onRemove }: { children: ReactNode; active?: boolean; onClick?: () => void; onRemove?: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm transition-colors',
        active ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink hover:border-slate-300',
      )}
    >
      {children}
      {active && <CheckIcon />}
      {onRemove && (
        <span
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          className="ml-1 text-current opacity-70 hover:opacity-100"
        >
          ×
        </span>
      )}
    </button>
  )
}
function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8.5l3.5 3.5L13 5" />
    </svg>
  )
}

export function SearchBox({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <label className={cn('flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm shadow-[0_1px_2px_rgba(15,23,42,0.04)] focus-within:border-brand', className)}>
      <svg viewBox="0 0 20 20" className="size-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="9" cy="9" r="5.5" />
        <path d="M13.5 13.5L17 17" strokeLinecap="round" />
      </svg>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full bg-transparent outline-none placeholder:text-muted" />
    </label>
  )
}

export const inputCls = 'h-10 w-full rounded-lg border border-line bg-white px-3 text-sm shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none focus:border-brand placeholder:text-muted'

export function SelectBox({ value, onChange, options, placeholder, allowClear }: { value: string; onChange: (v: string) => void; options: string[]; placeholder?: string; allowClear?: boolean }) {
  return (
    <div className="relative">
      <select value={value} onChange={(e) => onChange(e.target.value)} className={cn(inputCls, 'appearance-none pr-16', !value && 'text-muted')}>
        <option value="">{placeholder ?? 'Select…'}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <div className="pointer-events-none absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-2 text-muted">
        {allowClear && value && <span className="pointer-events-auto text-slate-400">×</span>}
        <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M4 6l4 4 4-4" /></svg>
      </div>
    </div>
  )
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="flex items-center">
      {steps.map((s, i) => {
        const done = i <= current
        return (
          <div key={s} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center">
              <div
                className={cn('flex size-9 items-center justify-center rounded-full border-2', done ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white')}
              >
                {i < current ? (
                  <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 8.5l3.5 3.5L13 5" />
                  </svg>
                ) : i === current ? (
                  <span className="size-2.5 rounded-full bg-white" />
                ) : null}
              </div>
              <span className={cn('mt-2 text-sm font-medium', done ? 'text-brand' : 'text-slate-400')}>{s}</span>
            </div>
            {i < steps.length - 1 && <div className={cn('mx-2 mb-6 h-0.5 flex-1', i < current ? 'bg-brand' : 'bg-slate-300')} />}
          </div>
        )
      })}
    </div>
  )
}

export function Pagination({ count, total, pageSize, onPage, page }: { count: number; total: number; pageSize: number; onPage: (p: number) => void; page: number }) {
  if (total <= pageSize) return null
  const pages = Math.ceil(total / pageSize)
  return (
    <div className="flex items-center justify-center gap-2 py-3 text-sm">
      {Array.from({ length: pages }, (_, i) => (
        <button key={i} onClick={() => onPage(i + 1)} className={cn('size-4 rounded-full', page === i + 1 ? 'bg-brand' : 'bg-slate-300 hover:bg-slate-400')} aria-label={`Page ${i + 1}`} />
      ))}
    </div>
  )
}

export function Momentum({ value }: { value: number | null }) {
  return <span className="tnum inline-flex size-16 items-center justify-center rounded-lg bg-momentum text-2xl font-medium text-white">{value ?? '-'}</span>
}

export function SimilarityBar({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-3">
      <span className="tnum text-sm">{value.toFixed(2)}</span>
      <div className="h-1.5 w-36 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-momentum" style={{ width: `${value * 100}%` }} />
      </div>
    </div>
  )
}
