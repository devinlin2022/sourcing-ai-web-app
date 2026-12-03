-- =====================================================================
-- Sourcing AI · 用户放权（RLS 行级安全策略，第 2 步执行）
-- 原则：
--   1. 匿名（anon）无权访问任何业务表，必须登录。
--   2. 登录用户可读基础数据（品类、供应商等），但敏感模块按套餐放权。
--   3. 用户私有数据（评分、RFP、shortlist、搜索任务）只能操作自己的行。
--   4. 套餐 / 到期日只能由管理员改。
-- =====================================================================

-- ---------- 1. 开启 RLS ----------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.advisories enable row level security;
alter table public.reports enable row level security;
alter table public.suppliers enable row level security;
alter table public.supplier_locations enable row level security;
alter table public.supplier_naics enable row level security;
alter table public.supplier_competitors enable row level security;
alter table public.risk_factors enable row level security;
alter table public.risk_factor_scores enable row level security;
alter table public.benchmarks enable row level security;
alter table public.discovery_jobs enable row level security;
alter table public.shortlist enable row level security;
alter table public.thought_items enable row level security;
alter table public.rfp_templates enable row level security;
alter table public.rfp_sessions enable row level security;

-- ---------- 2. 表级授权（grant）：登录用户才能访问 ----------
revoke all on all tables in schema public from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;

-- ---------- 3. 清理旧策略（便于重复执行） ----------
do $$
declare r record;
begin
  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public' and policyname like 'sai_%'
  loop
    execute format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- ---------- 4. profiles：只能看/改自己的资料（套餐字段由触发器保护） ----------
drop trigger if exists trg_protect_plan on public.profiles;
create trigger trg_protect_plan
  before update on public.profiles
  for each row execute function public.protect_plan_fields();

create policy sai_profiles_select on public.profiles
  for select to authenticated using (auth.uid() = id);
create policy sai_profiles_update on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
-- 用户注册后若无档案（例如老账号），允许自己补建
create policy sai_profiles_insert on public.profiles
  for insert to authenticated with check (auth.uid() = id);

-- ---------- 5. 基础数据：按模块放权 ----------
-- 品类 / 预警 / 报告：需要 category_watch
create policy sai_categories_read on public.categories
  for select to authenticated using (public.has_feature('category_watch'));
create policy sai_advisories_read on public.advisories
  for select to authenticated using (public.has_feature('category_watch'));
create policy sai_reports_read on public.reports
  for select to authenticated using (public.has_feature('category_watch'));

-- 供应商及子表：需要 supplier_watch
create policy sai_suppliers_read on public.suppliers
  for select to authenticated using (public.has_feature('supplier_watch'));
create policy sai_supplier_locations_read on public.supplier_locations
  for select to authenticated using (public.has_feature('supplier_watch'));
create policy sai_supplier_naics_read on public.supplier_naics
  for select to authenticated using (public.has_feature('supplier_watch'));
create policy sai_supplier_competitors_read on public.supplier_competitors
  for select to authenticated using (public.has_feature('supplier_watch'));

-- 风险因子：需要 supplier_watch
create policy sai_risk_factors_read on public.risk_factors
  for select to authenticated using (public.has_feature('supplier_watch'));
create policy sai_risk_factor_scores_read on public.risk_factor_scores
  for select to authenticated using (public.has_feature('supplier_watch'));

-- 思想领导力内容：需要 thought_leadership
create policy sai_thought_read on public.thought_items
  for select to authenticated using (public.has_feature('thought_leadership'));

-- RFP 模板：需要 rfp
create policy sai_rfp_templates_read on public.rfp_templates
  for select to authenticated using (public.has_feature('rfp'));

-- ---------- 6. 用户私有数据：只能操作自己的行 ----------
create policy sai_benchmarks_all on public.benchmarks
  for all to authenticated
  using (auth.uid() = user_id and public.has_feature('category_watch'))
  with check (auth.uid() = user_id and public.has_feature('category_watch'));

create policy sai_rfp_sessions_all on public.rfp_sessions
  for all to authenticated
  using (auth.uid() = user_id and public.has_feature('rfp'))
  with check (auth.uid() = user_id and public.has_feature('rfp'));

create policy sai_shortlist_all on public.shortlist
  for all to authenticated
  using (auth.uid() = user_id and public.has_feature('supplier_watch'))
  with check (auth.uid() = user_id and public.has_feature('supplier_watch'));

create policy sai_discovery_jobs_all on public.discovery_jobs
  for all to authenticated
  using (auth.uid() = user_id and public.has_feature('supplier_watch'))
  with check (auth.uid() = user_id and public.has_feature('supplier_watch'));

-- ---------- 7. 管理员调整某用户套餐的写法（在 SQL Editor 里执行）----------
-- 把某个用户升级为 pro、有效期 1 年（按邮箱）：
--   update public.profiles
--   set plan_tier = 'pro', plan_expires_at = current_date + 365
--   where email = 'user@example.com';
-- SQL Editor 以 postgres 角色运行，不受 authenticated 限制。
