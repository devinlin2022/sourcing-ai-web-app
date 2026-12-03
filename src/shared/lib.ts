import { clsx, type ClassValue } from 'clsx'

export function cn(...args: ClassValue[]) {
  return clsx(args)
}

// $109.7m / $2.3m / $320.0k / $0
export function money(v: number) {
  if (v === 0) return '$0'
  if (v >= 100) return `$${v.toFixed(1)}m`
  if (v >= 1) return `$${v.toFixed(1)}m`
  return `$${(v * 1000).toFixed(1)}k`
}

export function moneyBig(v: number) {
  return v >= 100 ? `$${v.toFixed(1)}m` : money(v)
}

export function prettyDate(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
}

export function prettyDateLong(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-US', { month: 'long', day: '2-digit', year: 'numeric' }).replace(',', ',')
}

export const slugOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
