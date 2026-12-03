import type { NewCategoryInput } from './types'

export function slugifyCategory(value: string) {
  return value.trim().toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64)
}

export function validateCategoryInput(input: NewCategoryInput) {
  const name = input.name.trim()
  const industry = input.industry.trim()
  if (name.length < 2 || name.length > 100) throw new Error('Commodity name must contain 2–100 characters.')
  if (!industry || industry.length > 100) throw new Error('Industry is required and must be under 100 characters.')
  if (!Number.isFinite(input.annual_spend) || input.annual_spend <= 0 || input.annual_spend > 1_000_000_000_000) throw new Error('Annual spend must be greater than 0 and below USD 1 trillion.')
  if (!slugifyCategory(name)) throw new Error('Commodity name must include letters or numbers.')
  return { name, industry, annual_spend: input.annual_spend }
}
