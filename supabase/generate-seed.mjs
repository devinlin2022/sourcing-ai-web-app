// 从 src/data/mock.ts 与 rfpTemplate.ts 生成 03_seed.sql，保证种子数据与前端 mock 完全一致。
// 用法：node supabase/generate-seed.mjs
import { build } from 'esbuild'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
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
rmSync(out, { force: true })

const q = (v) => (v === null || v === undefined ? 'null' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`)
const j = (v) => `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`
const arr = (v) => `array[${v.map((x) => q(x)).join(',')}]::text[]`

let sql = `-- =====================================================================
-- Sourcing AI · 公共示例种子数据（可选）
-- 由 supabase/generate-seed.mjs 从前端 mock 生成，与 Demo 界面一致。
-- 使用 ON CONFLICT / NOT EXISTS 跳过已有记录，不需要清空业务数据。
-- 完整非破坏式安装请使用生成的 00_all_in_one.sql。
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
sql += `-- 供应商竞品（该表没有自然唯一键，用 NOT EXISTS 保证重复执行不产生重复行）\ninsert into public.supplier_competitors (supplier_id, name, similarity, momentum, employees, hq)\nselect * from (values\n`
sql += withDetails.flatMap((s) => s.competitors.map((c) => `(${q(s.id)}, ${q(c.name)}, ${c.similarity}, ${c.momentum}, ${q(c.employees)}, ${q(c.hq)})`)).join(',\n')
sql += `\n) as v(supplier_id, name, similarity, momentum, employees, hq)\nwhere not exists (\n  select 1 from public.supplier_competitors c\n  where c.supplier_id = v.supplier_id and c.name = v.name\n);\n\n`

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

// 同步生成一份可重复执行、非破坏式的完整安装脚本。
// 旧 01_schema.sql 用于全新演示环境，包含 DROP；整合版只保留建表/函数定义，
// 再由 04_ux_upgrade.sql 补齐增量列、报价表和全部 RLS，最后注入同一套种子数据。
const schemaPath = join(root, 'supabase', '01_schema.sql')
const upgradePath = join(root, 'supabase', '04_ux_upgrade.sql')
let safeSchema = readFileSync(schemaPath, 'utf8')
safeSchema = safeSchema.slice(safeSchema.indexOf('create extension'))
safeSchema = safeSchema
  .split(/\r?\n/)
  .filter((line) => !/^drop (table|type) /i.test(line.trim()))
  .join('\n')
  .replace("create type public.plan_tier as enum ('trial', 'basic', 'pro', 'enterprise');", () => `do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typname = 'plan_tier') then
    create type public.plan_tier as enum ('trial', 'basic', 'pro', 'enterprise');
  end if;
end $$;`)
  .replace("create type public.risk_level as enum ('high', 'med_high', 'med', 'low', 'unrated');", () => `do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typname = 'risk_level') then
    create type public.risk_level as enum ('high', 'med_high', 'med', 'low', 'unrated');
  end if;
end $$;`)
  .replace("create type public.rfp_status as enum ('draft', 'sent', 'received', 'scored');", () => `do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typname = 'rfp_status') then
    create type public.rfp_status as enum ('draft', 'sent', 'received', 'scored');
  end if;
end $$;`)
  .replace(/create table public\./g, 'create table if not exists public.')
  .replace(/create index (?!if not exists)/g, 'create index if not exists ')

const upgradeFile = readFileSync(upgradePath, 'utf8')
const upgrade = upgradeFile.slice(upgradeFile.indexOf('-- 1.'))
// This file is intentionally NOT in appTables: clients may execute only its
// security-definer RPCs and must never receive direct table grants for API keys.
const aiSettings = readFileSync(join(root, 'supabase', '05_ai_settings.sql'), 'utf8')
const categoryManage = readFileSync(join(root, 'supabase', '06_category_manage.sql'), 'utf8')
const seedBody = sql.slice(sql.indexOf('-- 套餐功能放权'))
const appTables = [
  'plan_features', 'profiles', 'categories', 'advisories', 'reports', 'suppliers',
  'supplier_locations', 'supplier_naics', 'supplier_competitors', 'risk_factors',
  'risk_factor_scores', 'benchmarks', 'discovery_jobs', 'shortlist', 'thought_items',
  'rfp_templates', 'rfp_sessions', 'supplier_quotes', 'supplier_quote_costs',
]
const tableList = appTables.map((table) => `public.${table}`).join(', ')
const enableRls = appTables.map((table) => `alter table public.${table} enable row level security;`).join('\n')
const integrated = `-- =====================================================================
-- Sourcing AI · Supabase 完整整合安装脚本
-- 适用于全新项目，也可在已有 Sourcing AI 数据上重复执行。
-- 不 DROP 业务表、不删除用户数据；RLS 仍按登录用户和套餐严格隔离。
-- 本文件由 node supabase/generate-seed.mjs 生成，请通过源文件维护。
-- =====================================================================
begin;

${safeSchema}

${upgrade}

${aiSettings}

${categoryManage}

-- 行级安全：匿名角色无权访问业务表，authenticated 的表级权限仍受 RLS 限制。
${enableRls}
revoke all on ${tableList} from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on ${tableList} to authenticated;

-- 种子数据：与前端 Demo 的公共示例库一致；用户私有数据不在此插入。
${seedBody}

-- 后插入的公共 Category 也补齐年度采购额；AI/用户私有行不受影响。
update public.categories set annual_spend = spend * 1000000 where annual_spend is null;
update public.suppliers set source = 'seed' where created_by is null and source = '';

grant usage, select on sequence public.supplier_competitors_id_seq,
  public.supplier_quote_costs_id_seq to authenticated;

commit;

-- 验证：SQL Editor 中可另行执行（不要用 service_role 代替浏览器登录测试）。
-- select count(*) as public_categories from public.categories where created_by is null;
-- select count(*) as rfp_templates from public.rfp_templates;
-- select id, full_name, plan_tier, plan_expires_at from public.profiles where id = auth.uid();
`
writeFileSync(join(root, 'supabase', '00_all_in_one.sql'), integrated, 'utf8')
console.log('wrote supabase/00_all_in_one.sql', integrated.length, 'bytes')
