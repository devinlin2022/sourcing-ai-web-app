// 从 src/data/mock.ts 与 rfpTemplate.ts 生成 03_seed.sql，保证种子数据与前端 mock 完全一致。
// 用法：node supabase/generate-seed.mjs
import { build } from 'esbuild'
import { writeFileSync, rmSync } from 'node:fs'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url))
const out = join(root, 'supabase', '.seed-bundle.mjs')
await build({
  entryPoints: [join(root, 'src', 'data', 'mock.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: out,
  logLevel: 'silent',
})
const m = await import(pathToFileURL(out).href)

const q = (v) => (v === null || v === undefined ? 'null' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`)
const j = (v) => `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`
const arr = (v) => `array[${v.map((x) => q(x)).join(',')}]::text[]`

let sql = `-- =====================================================================
-- Sourcing AI · 种子数据（第 3 步执行，可选）
-- 由 supabase/generate-seed.mjs 从前端 mock 生成，数据与 version 1 界面一致。
-- 注意：slug / duns / name 有唯一约束，重复执行前请先清空对应表。
-- =====================================================================

-- 套餐功能放权
insert into public.plan_features (plan, feature_key) values
('trial', 'category_watch'), ('trial', 'supplier_watch'), ('trial', 'thought_leadership'), ('trial', 'abi'), ('trial', 'rfp'),
('basic', 'category_watch'), ('basic', 'supplier_watch'), ('basic', 'thought_leadership'), ('basic', 'abi'), ('basic', 'rfp'), ('basic', 'mmd'),
('pro', 'category_watch'), ('pro', 'supplier_watch'), ('pro', 'thought_leadership'), ('pro', 'abi'), ('pro', 'rfp'), ('pro', 'mmd'), ('pro', 'risk_mitigation'),
('enterprise', 'category_watch'), ('enterprise', 'supplier_watch'), ('enterprise', 'thought_leadership'), ('enterprise', 'abi'), ('enterprise', 'rfp'), ('enterprise', 'mmd'), ('enterprise', 'risk_mitigation'), ('enterprise', 'strategy_flexibility')
on conflict (plan, feature_key) do nothing;

-- 品类
insert into public.categories (id, slug, name, naics, unspc, spend, report_count, benchmark_count, health_score, health_label, availability, price, competition, risk, mom_delta, yoy_delta, podcast_month, podcast_next_release, podcast_audio_url) values
`
sql += m.MOCK_CATEGORIES.map(
  (c) =>
    `(${q(c.id)}, ${q(c.slug)}, ${q(c.name)}, ${q(c.naics)}, ${q(c.unspc)}, ${c.spend}, ${c.report_count}, ${typeof c.benchmark_count === 'number' ? c.benchmark_count : 'null'}, ${c.health_score}, ${q(c.health_label)}, ${c.health.availability}, ${c.health.price}, ${c.health.competition}, ${c.health.risk}, ${c.mom_delta}, ${c.yoy_delta}, ${q(c.podcast.month)}, ${q(c.podcast.next_release)}, ${q(c.podcast.audio_url)})`,
).join(',\n')
sql += `\non conflict (id) do nothing;\n\n`

// 预警与报告
sql += `-- 预警 / 新闻\ninsert into public.advisories (id, category_id, kind, title, summary, source, published_at) values\n`
sql += Object.values(m.MOCK_ADVISORIES).flat().map((a) => `(${q(a.id)}, ${q(a.category_id)}, ${q(a.kind)}, ${q(a.title)}, ${q(a.summary)}, ${q(a.source)}, ${q(a.published_at)})`).join(',\n')
sql += `\non conflict (id) do nothing;\n\n`
sql += `-- 报告\ninsert into public.reports (id, category_id, name, type, report_date, file_url) values\n`
sql += Object.values(m.MOCK_REPORTS).flat().map((r) => `(${q(r.id)}, ${q(r.category_id)}, ${q(r.name)}, ${q(r.type)}, ${q(r.report_date)}, ${q(r.file_url)})`).join(',\n')
sql += `\non conflict (id) do nothing;\n\n`

// 供应商
sql += `-- 供应商\ninsert into public.suppliers (id, duns, name, category, location, spend, srs, risk_level, attributes, updated_at, is_sample, followed, description, website, phone, hq, momentum, year_founded, employees, revenue, total_funding, diversity) values\n`
sql += m.MOCK_SUPPLIERS.map(
  (s) =>
    `(${q(s.id)}, ${q(s.duns)}, ${q(s.name)}, ${q(s.category)}, ${q(s.location)}, ${s.spend}, ${s.srs ?? 'null'}, ${q(s.risk_level)}, ${j(s.attributes)}, ${q(s.updated_at)}, ${s.is_sample}, ${s.followed}, ${q(s.description || null)}, ${q(s.website)}, ${q(s.phone)}, ${q(s.hq)}, ${s.momentum ?? 'null'}, ${s.year_founded ?? 'null'}, ${q(s.employees)}, ${q(s.revenue)}, ${q(s.total_funding)}, ${q(s.diversity)})`,
).join(',\n')
sql += `\non conflict (id) do nothing;\n\n`

const withDetails = m.MOCK_SUPPLIERS.filter((s) => s.locations.length || s.naics.length || s.competitors.length)
sql += `-- 供应商营业地\ninsert into public.supplier_locations (supplier_id, country) values\n`
sql += withDetails.flatMap((s) => s.locations.map((l) => `(${q(s.id)}, ${q(l)})`)).join(',\n')
sql += `\non conflict do nothing;\n\n`
sql += `-- 供应商 NAICS 分类\ninsert into public.supplier_naics (supplier_id, code, name, level) values\n`
sql += withDetails.flatMap((s) => s.naics.map((n) => `(${q(s.id)}, ${q(n.code)}, ${q(n.name)}, ${n.level})`)).join(',\n')
sql += `\non conflict do nothing;\n\n`
sql += `-- 供应商竞品\ninsert into public.supplier_competitors (supplier_id, name, similarity, momentum, employees, hq) values\n`
sql += withDetails.flatMap((s) => s.competitors.map((c) => `(${q(s.id)}, ${q(c.name)}, ${c.similarity}, ${c.momentum}, ${q(c.employees)}, ${q(c.hq)})`)).join(',\n')
sql += `;\n\n`

// 风险因子
sql += `-- 风险因子\ninsert into public.risk_factors (id, name, sort) values\n`
sql += m.MOCK_RISK_OVERVIEW.factors.map((f, i) => `(${q(f.id)}, ${q(f.name)}, ${i})`).join(',\n')
sql += `\non conflict (id) do nothing;\n\ninsert into public.risk_factor_scores (factor_id, high, med_high, med, low, unrated) values\n`
sql += m.MOCK_RISK_OVERVIEW.factors.map((f) => `(${q(f.id)}, ${f.bucket.high}, ${f.bucket.med_high}, ${f.bucket.med}, ${f.bucket.low}, ${f.bucket.unrated})`).join(',\n')
sql += `\non conflict (factor_id) do nothing;\n\n`

// 思想领导力
sql += `-- 思想领导力\ninsert into public.thought_items (id, title, summary, type, source, published_at, category, thumb) values\n`
sql += m.MOCK_THOUGHT.map((t) => `(${q(t.id)}, ${q(t.title)}, ${q(t.summary)}, ${q(t.type)}, ${q(t.source)}, ${q(t.published_at)}, ${q(t.category)}, ${q(t.thumb)})`).join(',\n')
sql += `\non conflict (id) do nothing;\n\n`

// RFP 模板
const tpl = m.GRAINS_CEREALS_RFP
sql += `-- RFx 问卷模板（Grains and Cereals）\ninsert into public.rfp_templates (id, name, scope, intro, business_need, geographic_scope, sections) values\n(${q(tpl.id)}, ${q(tpl.name)}, ${q(tpl.scope)}, ${q(tpl.intro)}, ${q(tpl.business_need)}, ${q(tpl.geographic_scope)}, ${j(tpl.sections)})\non conflict (id) do nothing;\n`

writeFileSync(join(root, 'supabase', '03_seed.sql'), sql, 'utf8')
console.log('wrote supabase/03_seed.sql', sql.length, 'bytes')
