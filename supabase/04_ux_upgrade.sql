-- =====================================================================
-- Sourcing AI · UX / Discovery / Benchmark 增量升级
-- 在已有 01 → 02 → 03 数据库上执行一次即可；可重复执行。
-- 不 drop 表、不删除现有数据，也不需要重新执行初始化 SQL。
-- =====================================================================

-- 1. 用户只能读取/修改自己的档案；老账户可补建 trial 档案，但不能自助升级套餐。
-- 2026-12-04 生产回归发现：部分早期项目缺少 profiles SELECT 策略，导致 has_feature()
-- 能读取档案、前端却得到空数组。这里显式重建完整的本人档案策略。
grant select, insert, update on public.profiles to authenticated;
drop trigger if exists trg_protect_plan on public.profiles;
create trigger trg_protect_plan
  before update on public.profiles
  for each row execute function public.protect_plan_fields();
drop policy if exists sai_profiles_select on public.profiles;
create policy sai_profiles_select on public.profiles
  for select to authenticated
  using (auth.uid() = id);
drop policy if exists sai_profiles_update on public.profiles;
create policy sai_profiles_update on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);
drop policy if exists sai_profiles_insert on public.profiles;
create policy sai_profiles_insert on public.profiles
  for insert to authenticated
  with check (
    auth.uid() = id
    and plan_tier = 'trial'
    and (plan_expires_at is null or plan_expires_at <= current_date + 2)
  );

-- 2. 用户自建 Category；created_by 为空的种子数据仍由所有有权限用户读取。
alter table public.categories
  add column if not exists industry text not null default '',
  add column if not exists annual_spend numeric(16,2),
  add column if not exists created_by uuid references auth.users (id) on delete cascade default auth.uid();

update public.categories
set annual_spend = spend * 1000000
where annual_spend is null;

create index if not exists idx_categories_created_by on public.categories (created_by);
drop policy if exists sai_categories_read on public.categories;
create policy sai_categories_read on public.categories
  for select to authenticated
  using (public.has_feature('category_watch') and (created_by is null or auth.uid() = created_by));

drop policy if exists sai_categories_insert on public.categories;
create policy sai_categories_insert on public.categories
  for insert to authenticated
  with check (public.has_feature('category_watch') and auth.uid() = created_by);
drop policy if exists sai_categories_update on public.categories;
create policy sai_categories_update on public.categories
  for update to authenticated
  using (public.has_feature('category_watch') and auth.uid() = created_by)
  with check (public.has_feature('category_watch') and auth.uid() = created_by);
drop policy if exists sai_categories_delete on public.categories;
create policy sai_categories_delete on public.categories
  for delete to authenticated
  using (public.has_feature('category_watch') and auth.uid() = created_by);

-- 3. AI 发现的供应商属于发现它们的用户；未经核验的候选人不会混入公共种子库。
alter table public.suppliers
  add column if not exists created_by uuid references auth.users (id) on delete cascade default auth.uid(),
  add column if not exists source text not null default 'seed',
  add column if not exists verification_status text not null default 'unverified';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'suppliers_verification_status_check') then
    alter table public.suppliers
      add constraint suppliers_verification_status_check check (verification_status in ('unverified', 'verified', 'rejected'));
  end if;
end $$;

create index if not exists idx_suppliers_created_by on public.suppliers (created_by);
drop policy if exists sai_suppliers_read on public.suppliers;
create policy sai_suppliers_read on public.suppliers
  for select to authenticated
  using (public.has_feature('supplier_watch') and (created_by is null or auth.uid() = created_by));
drop policy if exists sai_suppliers_insert on public.suppliers;
create policy sai_suppliers_insert on public.suppliers
  for insert to authenticated
  with check (public.has_feature('supplier_watch') and auth.uid() = created_by);
drop policy if exists sai_suppliers_update on public.suppliers;
create policy sai_suppliers_update on public.suppliers
  for update to authenticated
  using (public.has_feature('supplier_watch') and auth.uid() = created_by)
  with check (public.has_feature('supplier_watch') and auth.uid() = created_by);

-- 4. Discovery 任务保留模型返回的结构化结果和失败原因，便于刷新后审计。
alter table public.discovery_jobs
  add column if not exists results jsonb not null default '[]'::jsonb,
  add column if not exists provider text,
  add column if not exists error_message text;

-- 生产回归发现旧库的私有数据 ALL 策略可能不存在；显式重建，且仍严格限定本人行。
grant select, insert, update, delete on public.discovery_jobs to authenticated;
drop policy if exists sai_discovery_jobs_all on public.discovery_jobs;
create policy sai_discovery_jobs_all on public.discovery_jobs
  for all to authenticated
  using (auth.uid() = user_id and public.has_feature('supplier_watch'))
  with check (auth.uid() = user_id and public.has_feature('supplier_watch'));

-- Discovery 的候选供应商可以直接进入 Shortlist，不强制错误关联到 cat-corn。
alter table public.shortlist alter column category_id drop not null;

-- 5. 正式报价与成本拆解。此版本不 seed 正式报价；无数据时前端明确显示 Under development。
create table if not exists public.supplier_quotes (
  id          text primary key,
  user_id     uuid not null references auth.users (id) on delete cascade default auth.uid(),
  category_id text not null references public.categories (id) on delete cascade,
  supplier_id text not null references public.suppliers (id) on delete cascade,
  currency    text not null default 'USD',
  unit        text not null default 'MT',
  unit_price  numeric(14,2) not null check (unit_price > 0),
  valid_from  date,
  valid_to    date,
  source      text not null default 'manual',
  created_at  timestamptz not null default now()
);

create table if not exists public.supplier_quote_costs (
  id             bigserial primary key,
  quote_id       text not null references public.supplier_quotes (id) on delete cascade,
  component_key  text not null,
  component_label text not null,
  percentage     numeric(5,2) not null check (percentage >= 0 and percentage <= 100),
  amount         numeric(14,2),
  unique (quote_id, component_key)
);

create index if not exists idx_supplier_quotes_user_category on public.supplier_quotes (user_id, category_id);
create index if not exists idx_supplier_quote_costs_quote on public.supplier_quote_costs (quote_id);
alter table public.supplier_quotes enable row level security;
alter table public.supplier_quote_costs enable row level security;
grant select, insert, update, delete on public.supplier_quotes to authenticated;
grant select, insert, update, delete on public.supplier_quote_costs to authenticated;
grant usage, select on sequence public.supplier_quote_costs_id_seq to authenticated;

drop policy if exists sai_supplier_quotes_all on public.supplier_quotes;
create policy sai_supplier_quotes_all on public.supplier_quotes
  for all to authenticated
  using (auth.uid() = user_id and public.has_feature('category_watch'))
  with check (auth.uid() = user_id and public.has_feature('category_watch'));
drop policy if exists sai_supplier_quote_costs_all on public.supplier_quote_costs;
create policy sai_supplier_quote_costs_all on public.supplier_quote_costs
  for all to authenticated
  using (
    exists (
      select 1 from public.supplier_quotes q
      where q.id = quote_id and q.user_id = auth.uid() and public.has_feature('category_watch')
    )
  )
  with check (
    exists (
      select 1 from public.supplier_quotes q
      where q.id = quote_id and q.user_id = auth.uid() and public.has_feature('category_watch')
    )
  );

-- 6. 公共种子数据读取策略。生产回归发现旧库这些 SELECT 策略缺失，
-- 导致 RFx 模板、Thought Leadership、预警、报告和供应商子表静默返回空数组。
grant select on public.advisories, public.reports, public.supplier_locations,
  public.supplier_naics, public.supplier_competitors, public.risk_factors,
  public.risk_factor_scores, public.thought_items, public.rfp_templates to authenticated;
drop policy if exists sai_advisories_read on public.advisories;
create policy sai_advisories_read on public.advisories
  for select to authenticated using (public.has_feature('category_watch'));
drop policy if exists sai_reports_read on public.reports;
create policy sai_reports_read on public.reports
  for select to authenticated using (public.has_feature('category_watch'));
drop policy if exists sai_supplier_locations_read on public.supplier_locations;
create policy sai_supplier_locations_read on public.supplier_locations
  for select to authenticated using (public.has_feature('supplier_watch'));
drop policy if exists sai_supplier_naics_read on public.supplier_naics;
create policy sai_supplier_naics_read on public.supplier_naics
  for select to authenticated using (public.has_feature('supplier_watch'));
drop policy if exists sai_supplier_competitors_read on public.supplier_competitors;
create policy sai_supplier_competitors_read on public.supplier_competitors
  for select to authenticated using (public.has_feature('supplier_watch'));
drop policy if exists sai_risk_factors_read on public.risk_factors;
create policy sai_risk_factors_read on public.risk_factors
  for select to authenticated using (public.has_feature('supplier_watch'));
drop policy if exists sai_risk_factor_scores_read on public.risk_factor_scores;
create policy sai_risk_factor_scores_read on public.risk_factor_scores
  for select to authenticated using (public.has_feature('supplier_watch'));
drop policy if exists sai_thought_read on public.thought_items;
create policy sai_thought_read on public.thought_items
  for select to authenticated using (public.has_feature('thought_leadership'));
drop policy if exists sai_rfp_templates_read on public.rfp_templates;
create policy sai_rfp_templates_read on public.rfp_templates
  for select to authenticated using (public.has_feature('rfp'));

-- 7. 其余用户私有数据策略：Benchmark、Shortlist 和 RFx 也只能操作本人的行。
grant select, insert, update, delete on public.benchmarks, public.shortlist, public.rfp_sessions to authenticated;
drop policy if exists sai_benchmarks_all on public.benchmarks;
create policy sai_benchmarks_all on public.benchmarks
  for all to authenticated
  using (auth.uid() = user_id and public.has_feature('category_watch'))
  with check (auth.uid() = user_id and public.has_feature('category_watch'));
drop policy if exists sai_shortlist_all on public.shortlist;
create policy sai_shortlist_all on public.shortlist
  for all to authenticated
  using (auth.uid() = user_id and public.has_feature('supplier_watch'))
  with check (auth.uid() = user_id and public.has_feature('supplier_watch'));
drop policy if exists sai_rfp_sessions_all on public.rfp_sessions;
create policy sai_rfp_sessions_all on public.rfp_sessions
  for all to authenticated
  using (auth.uid() = user_id and public.has_feature('rfp'))
  with check (auth.uid() = user_id and public.has_feature('rfp'));

-- 8. 执行后建议验证（应返回当前用户自己的档案，且可以读取公共 Category）。
-- select id, full_name, company, plan_tier, plan_expires_at from public.profiles where id = auth.uid();
-- select count(*) as visible_categories from public.categories;
