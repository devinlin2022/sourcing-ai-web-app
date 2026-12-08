-- =====================================================================
-- Sourcing AI · Supabase 完整整合安装脚本
-- 适用于全新项目，也可在已有 Sourcing AI 数据上重复执行。
-- 不 DROP 业务表、不删除用户数据；RLS 仍按登录用户和套餐严格隔离。
-- 本文件由 node supabase/generate-seed.mjs 生成，请通过源文件维护。
-- =====================================================================
begin;

create extension if not exists pgcrypto;

-- ---------- 枚举 ----------
do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typname = 'plan_tier') then
    create type public.plan_tier as enum ('trial', 'basic', 'pro', 'enterprise');
  end if;
end $$;
do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typname = 'risk_level') then
    create type public.risk_level as enum ('high', 'med_high', 'med', 'low', 'unrated');
  end if;
end $$;
do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typname = 'rfp_status') then
    create type public.rfp_status as enum ('draft', 'sent', 'received', 'scored');
  end if;
end $$;

-- ---------- 套餐与功能放权 ----------
create table if not exists public.plan_features (
  plan        public.plan_tier not null,
  feature_key text not null,
  primary key (plan, feature_key)
);

create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  email           text,
  full_name       text not null default '',
  company         text not null default '',
  plan_tier       public.plan_tier not null default 'trial',
  plan_expires_at date,
  created_at      timestamptz not null default now()
);

-- 当前登录用户是否拥有某功能（套餐 + 未过期）。RLS 策略和前端共用这套规则。
create or replace function public.has_feature(p_feature text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join public.plan_features pf on pf.plan = p.plan_tier
    where p.id = auth.uid()
      and pf.feature_key = p_feature
      and (p.plan_expires_at is null or p.plan_expires_at >= current_date)
  );
$$;
grant execute on function public.has_feature(text) to authenticated;

-- 注册即自动建档（默认 trial，2 天后到期，与界面横幅一致）
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, company, plan_expires_at)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'company', ''),
    current_date + 2
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 用户不能自行改套餐 / 到期日（只能由 service_role / 管理员改）
create or replace function public.protect_plan_fields()
returns trigger
language plpgsql
as $$
begin
  if (old.plan_tier is distinct from new.plan_tier or old.plan_expires_at is distinct from new.plan_expires_at)
     and auth.role() = 'authenticated' then
    raise exception 'plan_tier / plan_expires_at can only be changed by an administrator';
  end if;
  return new;
end;
$$;

-- ---------- 品类 ----------
create table if not exists public.categories (
  id                  text primary key,
  slug                text not null unique,
  name                text not null,
  naics               text,
  unspc               text,
  spend               numeric(14,2) not null default 0,
  report_count        int not null default 0,
  benchmark_count     int,
  health_score        int not null default 60,
  health_label        text not null default 'Good',
  availability        int not null default 50,
  price               int not null default 50,
  competition         int not null default 50,
  risk                int not null default 50,
  mom_delta           int not null default 0,
  yoy_delta           int not null default 0,
  podcast_month       text,
  podcast_next_release text,
  podcast_audio_url   text
);

create table if not exists public.advisories (
  id           text primary key,
  category_id  text not null references public.categories (id) on delete cascade,
  kind         text not null check (kind in ('advisory', 'news')),
  title        text not null,
  summary      text,
  source       text,
  published_at date not null default current_date
);

create table if not exists public.reports (
  id          text primary key,
  category_id text not null references public.categories (id) on delete cascade,
  name        text not null,
  type        text,
  report_date text,
  file_url    text
);

-- 报告数自动同步到品类表
create or replace function public.sync_report_count()
returns trigger
language plpgsql
as $$
begin
  update public.categories c
  set report_count = (select count(*) from public.reports r where r.category_id = coalesce(new.category_id, old.category_id))
  where c.id = coalesce(new.category_id, old.category_id);
  return null;
end;
$$;
drop trigger if exists trg_sync_report_count on public.reports;
create trigger trg_sync_report_count
  after insert or delete on public.reports
  for each row execute function public.sync_report_count();

-- ---------- 供应商 ----------
create table if not exists public.suppliers (
  id            text primary key,
  duns          text unique,
  name          text not null,
  category      text,
  location      text,
  spend         numeric(14,2) not null default 0,
  srs           int,
  risk_level    public.risk_level not null default 'unrated',
  attributes    jsonb not null default '[]'::jsonb,
  updated_at    text,
  is_sample     boolean not null default true,
  followed      boolean not null default true,
  description   text,
  website       text,
  phone         text,
  hq            text,
  momentum      int,
  year_founded  int,
  employees     text,
  revenue       text,
  total_funding text,
  diversity     text
);

create table if not exists public.supplier_locations (
  supplier_id text not null references public.suppliers (id) on delete cascade,
  country     text not null,
  primary key (supplier_id, country)
);
create table if not exists public.supplier_naics (
  supplier_id text not null references public.suppliers (id) on delete cascade,
  code        text not null,
  name        text not null,
  level       int not null,
  primary key (supplier_id, code, level)
);
create table if not exists public.supplier_competitors (
  id          bigserial primary key,
  supplier_id text not null references public.suppliers (id) on delete cascade,
  name        text not null,
  similarity  numeric(4,2) not null,
  momentum    int,
  employees   text,
  hq          text
);

-- ---------- 风险因子 ----------
create table if not exists public.risk_factors (
  id   text primary key,
  name text not null unique,
  sort int not null default 0
);
create table if not exists public.risk_factor_scores (
  factor_id text not null references public.risk_factors (id) on delete cascade,
  high      int not null default 0,
  med_high  int not null default 0,
  med       int not null default 0,
  low       int not null default 0,
  unrated   int not null default 0,
  primary key (factor_id)
);

-- ---------- 用户私有数据 ----------
create table if not exists public.benchmarks (
  user_id    uuid not null references auth.users (id) on delete cascade,
  category_id text not null references public.categories (id) on delete cascade,
  key        text not null,
  built      boolean not null default true,
  score      numeric(4,1),
  rank       int,
  peers      int,
  answers    jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, category_id, key)
);

create table if not exists public.discovery_jobs (
  id           text primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  product_type text not null,
  company_type text,
  countries    text[] not null default '{}',
  keywords     text[] not null default '{}',
  status       text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed')),
  result_ids   text[] not null default '{}',
  created_at   timestamptz not null default now(),
  finished_at  timestamptz
);

create table if not exists public.shortlist (
  id          text primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  supplier_id text not null references public.suppliers (id) on delete cascade,
  category_id text not null references public.categories (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (user_id, supplier_id)
);

create table if not exists public.thought_items (
  id           text primary key,
  title        text not null,
  summary      text,
  type         text,
  source       text,
  published_at text,
  category     text,
  thumb        text not null default 'bowling' check (thumb in ('bowling', 'beige', 'award'))
);

create table if not exists public.rfp_templates (
  id               text primary key,
  name             text not null,
  scope            text,
  intro            text,
  business_need    text,
  geographic_scope text,
  sections         jsonb not null default '[]'::jsonb
);
create table if not exists public.rfp_sessions (
  id            text primary key,
  user_id       uuid not null references auth.users (id) on delete cascade,
  category_id   text not null references public.categories (id) on delete cascade,
  supplier_name text not null,
  template_id   text references public.rfp_templates (id),
  status        public.rfp_status not null default 'draft',
  answers       jsonb not null default '{}'::jsonb,
  scores        jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists idx_rfp_sessions_user_cat on public.rfp_sessions (user_id, category_id);
create index if not exists idx_shortlist_user on public.shortlist (user_id);
create index if not exists idx_suppliers_name on public.suppliers (lower(name));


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


-- Personal OpenAI-compatible AI settings.
-- The API key is write-only from the browser: no table SELECT/INSERT/UPDATE/DELETE
-- grants are given to anon or authenticated. Edge Functions read it with the
-- server-only service role after authenticating the user.

create table if not exists public.user_ai_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  api_key text not null default '',
  base_url text not null default 'https://api.siliconflow.cn/v1',
  model text not null default 'deepseek-ai/DeepSeek-V4.1-Flash',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_ai_settings enable row level security;
revoke all on table public.user_ai_settings from public, anon, authenticated;

create or replace function public.get_user_ai_settings()
returns table (base_url text, model text, has_api_key boolean, updated_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  return query
  select s.base_url, s.model, (length(s.api_key) > 0), s.updated_at
  from public.user_ai_settings s
  where s.user_id = auth.uid();

  if not found then
    return query select
      'https://api.siliconflow.cn/v1'::text,
      'deepseek-ai/DeepSeek-V4.1-Flash'::text,
      false,
      null::timestamptz;
  end if;
end;
$$;

create or replace function public.save_user_ai_settings(
  p_api_key text default null,
  p_base_url text default 'https://api.siliconflow.cn/v1',
  p_model text default 'deepseek-ai/DeepSeek-V4.1-Flash'
)
returns table (base_url text, model text, has_api_key boolean, updated_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_base_url text := btrim(coalesce(p_base_url, ''));
  v_model text := btrim(coalesce(p_model, ''));
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if v_base_url = '' or length(v_base_url) > 500 or v_base_url !~ '^https://' or v_base_url ~ '\s' then
    raise exception 'Base URL must be a valid HTTPS URL';
  end if;
  if v_model = '' or length(v_model) > 200 then
    raise exception 'Model is required and must be at most 200 characters';
  end if;
  if p_api_key is not null and length(p_api_key) > 1000 then
    raise exception 'API key is too long';
  end if;

  insert into public.user_ai_settings as s (user_id, api_key, base_url, model, updated_at)
  values (
    auth.uid(),
    case when p_api_key is null then '' else btrim(p_api_key) end,
    v_base_url,
    v_model,
    now()
  )
  on conflict (user_id) do update set
    api_key = case when p_api_key is null then s.api_key else btrim(p_api_key) end,
    base_url = excluded.base_url,
    model = excluded.model,
    updated_at = now();

  return query select * from public.get_user_ai_settings();
end;
$$;

revoke all on function public.get_user_ai_settings() from public, anon;
revoke all on function public.save_user_ai_settings(text, text, text) from public, anon;
grant execute on function public.get_user_ai_settings() to authenticated;
grant execute on function public.save_user_ai_settings(text, text, text) to authenticated;


-- Allow authenticated Category Watch users to edit/delete shared sample categories
-- (created_by IS NULL) as well as their own categories. Insert remains user-owned.
-- Run this once in Supabase SQL Editor after 04_ux_upgrade.sql / 05_ai_settings.sql.

drop policy if exists sai_categories_update on public.categories;
create policy sai_categories_update on public.categories
  for update to authenticated
  using (public.has_feature('category_watch') and (created_by is null or auth.uid() = created_by))
  with check (public.has_feature('category_watch') and (created_by is null or auth.uid() = created_by));

drop policy if exists sai_categories_delete on public.categories;
create policy sai_categories_delete on public.categories
  for delete to authenticated
  using (public.has_feature('category_watch') and (created_by is null or auth.uid() = created_by));


-- 行级安全：匿名角色无权访问业务表，authenticated 的表级权限仍受 RLS 限制。
alter table public.plan_features enable row level security;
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
alter table public.supplier_quotes enable row level security;
alter table public.supplier_quote_costs enable row level security;
revoke all on public.plan_features, public.profiles, public.categories, public.advisories, public.reports, public.suppliers, public.supplier_locations, public.supplier_naics, public.supplier_competitors, public.risk_factors, public.risk_factor_scores, public.benchmarks, public.discovery_jobs, public.shortlist, public.thought_items, public.rfp_templates, public.rfp_sessions, public.supplier_quotes, public.supplier_quote_costs from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.plan_features, public.profiles, public.categories, public.advisories, public.reports, public.suppliers, public.supplier_locations, public.supplier_naics, public.supplier_competitors, public.risk_factors, public.risk_factor_scores, public.benchmarks, public.discovery_jobs, public.shortlist, public.thought_items, public.rfp_templates, public.rfp_sessions, public.supplier_quotes, public.supplier_quote_costs to authenticated;

-- 种子数据：与前端 Demo 的公共示例库一致；用户私有数据不在此插入。
-- 套餐功能放权
insert into public.plan_features (plan, feature_key) values
('trial', 'category_watch'), ('trial', 'supplier_watch'), ('trial', 'thought_leadership'), ('trial', 'abi'), ('trial', 'rfp'),
('basic', 'category_watch'), ('basic', 'supplier_watch'), ('basic', 'thought_leadership'), ('basic', 'abi'), ('basic', 'rfp'), ('basic', 'mmd'),
('pro', 'category_watch'), ('pro', 'supplier_watch'), ('pro', 'thought_leadership'), ('pro', 'abi'), ('pro', 'rfp'), ('pro', 'mmd'), ('pro', 'risk_mitigation'),
('enterprise', 'category_watch'), ('enterprise', 'supplier_watch'), ('enterprise', 'thought_leadership'), ('enterprise', 'abi'), ('enterprise', 'rfp'), ('enterprise', 'mmd'), ('enterprise', 'risk_mitigation'), ('enterprise', 'strategy_flexibility')
on conflict (plan, feature_key) do nothing;

-- 品类
insert into public.categories (id, slug, name, naics, unspc, spend, report_count, benchmark_count, health_score, health_label, availability, price, competition, risk, mom_delta, yoy_delta, podcast_month, podcast_next_release, podcast_audio_url) values
('cat-cocamidopropyl-betaine-capb', 'cocamidopropyl-betaine-capb', 'Cocamidopropyl Betaine (CAPB)', '325611', '12161909', 1, 1, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-corn', 'corn', 'Corn', '311221', '10151513', 2, 37, null, 59, 'Good', 40, 60, 71, 66, 9, -3, 'October 2026', 'November 2026', null),
('cat-fatty-acids', 'fatty-acids', 'Fatty Acids', '325199', '12161909', 1, 1, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-fatty-alcohols', 'fatty-alcohols', 'Fatty Alcohols', '325199', '12161909', 1, 1, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-glycerin', 'glycerin', 'Glycerin', '325999', '12161909', 0, 1, null, 52, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-natural-gas', 'natural-gas', 'Natural Gas', '221210', '10101704', 100, 10, null, 64, 'Good', 55, 60, 65, 62, 3, 4, 'October 2026', 'November 2026', null),
('cat-palm-kernel-oil', 'palm-kernel-oil', 'Palm Kernel Oil', '311222', '10141016', 1, 1, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-polypropylene', 'polypropylene', 'Polypropylene', '325211', '13160005', 0.1, 11, null, 61, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-precipitated-silica', 'precipitated-silica', 'Precipitated Silica', '325182', '11191605', 0, 2, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-sodium-laureth-sulfate', 'sodium-laureth-sulfate', 'Sodium Laureth Sulfate', '325611', '12161909', 1, 1, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-sodium-tripolyphosphate', 'sodium-tripolyphosphate', 'Sodium Tripolyphosphate', '325131', '12161909', 0.6, 2, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-sorbitol', 'sorbitol', 'Sorbitol', '311222', '10141016', 0.5, 1, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-specialty-surfactants', 'specialty-surfactants', 'Specialty Surfactants', '325611', '12161909', 1, 4, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-zeolites', 'zeolites', 'Zeolites', '325998', '11191605', 0.5, 3, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null)
on conflict (id) do nothing;

-- 预警 / 新闻
insert into public.advisories (id, category_id, kind, title, summary, source, published_at) values
('adv-1', 'cat-corn', 'advisory', 'Advisory Update_Middle East Conflict Impacts', 'Middle East tensions escalated shipping routes and freight costs for grain exports.', null, '2026-11-23'),
('adv-2', 'cat-corn', 'advisory', 'Advisory Update_Middle East Conflict Impacts', 'The latest advisory assesses the exposure of corn supply chains to Red Sea disruptions.', null, '2026-11-13'),
('adv-3', 'cat-corn', 'advisory', 'New News Letter available for Corn', 'The monthly Corn newsletter summarizes price movements, harvest progress and trade policy.', null, '2026-11-04'),
('news-1', 'cat-corn', 'news', 'Invest $90K in three farm processors for $2.4M', 'Pluang is investing $90,000 equally in three African farm processors to secure corn sourcing.', 'Pluang', '2026-11-30'),
('news-2', 'cat-corn', 'news', 'Climate Milestones', 'Puro.earth certified and issued removal credits for regenerative corn farms.', 'Cleanthesky', '2026-11-29'),
('news-3', 'cat-corn', 'news', 'Puro.earth Issues Record 280,449 Carbon Removal Credits', 'Puro.earth has certified and issued a record volume of CORC credits in the latest issuance.', 'Carbon Herald', '2026-11-26'),
('capb-adv-1', 'cat-cocamidopropyl-betaine-capb', 'advisory', 'Advisory Update_Southeast Asia Feedstock Tightness', 'Coconut-derived feedstock prices increased on lower oleochemical output.', null, '2026-11-20'),
('capb-news-1', 'cat-cocamidopropyl-betaine-capb', 'news', 'Oleochemical capacity expansion announced in Indonesia', 'Two producers announced new fatty amine capacity coming online in 2027.', 'ICIS', '2026-11-27')
on conflict (id) do nothing;

-- 报告
insert into public.reports (id, category_id, name, type, report_date, file_url) values
('rep-1', 'cat-corn', 'Category Forecast – Global', 'Global', 'December 1, 2026', null),
('rep-2', 'cat-corn', 'Monthly Market Update – North America', 'North America', 'November 8, 2026', null),
('rep-3', 'cat-corn', 'Cost Driver Analysis – APAC', 'APAC', 'October 15, 2026', null),
('rep-4', 'cat-corn', 'Category Forecast – Europe', 'Europe', 'September 22, 2026', null),
('rep-5', 'cat-corn', 'Monthly Market Update – Global', 'Global', 'August 2, 2026', null),
('rep-6', 'cat-corn', 'Cost Driver Analysis – North America', 'North America', 'July 9, 2026', null),
('rep-7', 'cat-corn', 'Category Forecast – APAC', 'APAC', 'June 16, 2026', null),
('rep-8', 'cat-corn', 'Monthly Market Update – Europe', 'Europe', 'May 23, 2026', null),
('rep-9', 'cat-corn', 'Cost Driver Analysis – Global', 'Global', 'April 3, 2026', null),
('rep-10', 'cat-corn', 'Category Forecast – North America', 'North America', 'March 10, 2026', null),
('rep-11', 'cat-corn', 'Monthly Market Update – APAC', 'APAC', 'February 17, 2026', null),
('rep-12', 'cat-corn', 'Cost Driver Analysis – Europe', 'Europe', 'January 24, 2026', null),
('rep-13', 'cat-corn', 'Category Forecast – Global', 'Global', 'December 4, 2025', null),
('rep-14', 'cat-corn', 'Monthly Market Update – North America', 'North America', 'November 11, 2025', null),
('rep-15', 'cat-corn', 'Cost Driver Analysis – APAC', 'APAC', 'October 18, 2025', null),
('rep-16', 'cat-corn', 'Category Forecast – Europe', 'Europe', 'September 25, 2025', null),
('rep-17', 'cat-corn', 'Monthly Market Update – Global', 'Global', 'August 5, 2025', null),
('rep-18', 'cat-corn', 'Cost Driver Analysis – North America', 'North America', 'July 12, 2025', null),
('rep-19', 'cat-corn', 'Category Forecast – APAC', 'APAC', 'June 19, 2025', null),
('rep-20', 'cat-corn', 'Monthly Market Update – Europe', 'Europe', 'May 26, 2025', null),
('rep-21', 'cat-corn', 'Cost Driver Analysis – Global', 'Global', 'April 6, 2025', null),
('rep-22', 'cat-corn', 'Category Forecast – North America', 'North America', 'March 13, 2025', null),
('rep-23', 'cat-corn', 'Monthly Market Update – APAC', 'APAC', 'February 20, 2025', null),
('rep-24', 'cat-corn', 'Cost Driver Analysis – Europe', 'Europe', 'January 27, 2025', null),
('rep-25', 'cat-corn', 'Category Forecast – Global', 'Global', 'December 7, 2024', null),
('rep-26', 'cat-corn', 'Monthly Market Update – North America', 'North America', 'November 14, 2024', null),
('rep-27', 'cat-corn', 'Cost Driver Analysis – APAC', 'APAC', 'October 21, 2024', null),
('rep-28', 'cat-corn', 'Category Forecast – Europe', 'Europe', 'September 1, 2024', null),
('rep-29', 'cat-corn', 'Monthly Market Update – Global', 'Global', 'August 8, 2024', null),
('rep-30', 'cat-corn', 'Cost Driver Analysis – North America', 'North America', 'July 15, 2024', null),
('rep-31', 'cat-corn', 'Category Forecast – APAC', 'APAC', 'June 22, 2024', null),
('rep-32', 'cat-corn', 'Monthly Market Update – Europe', 'Europe', 'May 2, 2024', null),
('rep-33', 'cat-corn', 'Cost Driver Analysis – Global', 'Global', 'April 9, 2024', null),
('rep-34', 'cat-corn', 'Category Forecast – North America', 'North America', 'March 16, 2024', null),
('rep-35', 'cat-corn', 'Monthly Market Update – APAC', 'APAC', 'February 23, 2024', null),
('rep-36', 'cat-corn', 'Cost Driver Analysis – Europe', 'Europe', 'January 3, 2024', null),
('rep-37', 'cat-corn', 'Category Forecast – Global', 'Global', 'December 10, 2023', null),
('rep-capb-1', 'cat-cocamidopropyl-betaine-capb', 'Cocamidopropyl Betaine (CAPB)', 'Global', 'November 16,2026', null)
on conflict (id) do nothing;

-- 供应商
insert into public.suppliers (id, duns, name, category, location, spend, srs, risk_level, attributes, updated_at, is_sample, followed, description, website, phone, hq, momentum, year_founded, employees, revenue, total_funding, diversity) values
('sup-contemporary', '421303375', 'Contemporary Amperex', 'General', 'Fujian, CHINA', 0, 57, 'med_high', '["Categories: Gene…","+8 More"]'::jsonb, 'Dec 02, 11:39 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-msc-1', '480990902', 'MSC MEDITERRANEAN SHIPPING', 'General', 'GENÈVE, SWITZERLAND', 0, 23, 'low', '[]'::jsonb, 'Dec 02, 11:28 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-msc-2', '482729055', 'MSC Mediterranea Shipping', 'Ocean Freight', 'GENÈVE, SWITZERLAND', 2.3, 18, 'low', '[]'::jsonb, 'Dec 02, 11:18 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-expeditors-1', '793871831', 'Expeditors International', 'Ocean Freight', 'Washington, USA', 0.32, 21, 'low', '["Categories: Indir…","+7 More"]'::jsonb, 'Dec 02, 10:32 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-dhl', '341020188', 'DHL AG', 'Courier, Express', 'Nordrhein-Westfalen, GERMANY', 6, 16, 'low', '["Categories: Raw …","+7 More"]'::jsonb, 'Dec 02, 10:48 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-expeditors-2', '035239425', 'EXPEDORS INTERNATIONAL', 'Road Freight', 'Washington, USA', 3.2, 24, 'low', '["Categories: Indir…","+7 More"]'::jsonb, 'Dec 02, 10:54 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-gazprom', '357489306', 'GAZPROM MEZHRREGIONGAS', 'Antibody Vac…', 'Perm region, RUSSIAN FEDERATION', 100, 100, 'high', '["Categories: Gene…","+7 More"]'::jsonb, 'Nov 28, 11:04 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-halliburton', '964409007', 'HALLIBURTON COMPANY', 'Industrial Pu…', 'Texas, USA', 100, 32, 'med', '["Categories: Gene…","+7 More"]'::jsonb, 'Dec 02, 11:41 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-ardagh', '896134660', 'ARDAGH PACKAGING', 'Glass Bottles', 'CO DUBLIN, IRELAND', 20, 21, 'low', '["Categories: Gene…","+7 More"]'::jsonb, 'Dec 02, 11:24 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-smurfit', '219548716', 'SMURFIT KAPPA PACKAGING', 'Carton Boards', 'IRELAND', 10, 35, 'med', '["Categories: Gene…","+7 More"]'::jsonb, 'Nov 28, 11:04 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-bunge', '001847803', 'Bunge', 'Corn', 'St. Louis, USA', 0, 59, 'med', '[]'::jsonb, 'Dec 02, 11:30 am', true, false, 'Bunge Limited operates as a global agribusiness and food company. It sources, processes and supplies oilseed and grain products and ingredients.', 'bunge.com', '+1 314 292 2000', 'United States', 59, 1818, '10,000+', '$10B+', '-', '-'),
('sup-cargill', '595129230', 'Cargill', 'Corn', 'Singapore', 0, 57, 'med', '[]'::jsonb, 'Dec 02, 11:30 am', true, false, 'Cargill, Incorporated provides agricultural products. The Company produces grains and oilseeds and provides farmer services and risk management solutions, as well as offers animal nutrition, refined oils and starches.', 'cargill.com', '+1 800-227-4455', 'Singapore', 57, 1865, '1-10', '$10B+', '-', '-'),
('sup-adm', '001572276', 'ADM', 'Corn', 'Chicago, USA', 0, 55, 'med', '[]'::jsonb, 'Dec 02, 11:00 am', true, false, 'Archer-Daniels-Midland Company procures, transports, stores, processes, and merchandises agricultural commodities and ingredients.', 'adm.com', null, 'United States', 55, 1902, '10,000+', '$10B+', null, null),
('sup-ingredion', '001447878', 'Ingredion', 'Corn', 'Westchester, USA', 0, 48, 'med', '[]'::jsonb, 'Dec 02, 11:00 am', true, false, 'Ingredion Incorporated provides ingredient solutions for the food, beverage, brewing and pharmaceutical industries.', 'ingredion.com', null, 'United States', 48, 1906, '10,000+', '$10B+', null, null),
('sup-tate', '001052813', 'Tate & Lyle', 'Corn', 'London, UK', 0, 71, 'med_high', '[]'::jsonb, 'Dec 02, 11:00 am', true, false, 'Tate & Lyle PLC provides ingredients and solutions for the food, beverage and industrial markets.', 'tateandlyle.com', null, 'United Kingdom', 71, 1921, '1,000-10,000', '$10B+', null, null),
('sup-syngenta', '115245570', 'Syngenta', 'Corn', 'Basel, Switzerland', 0, 37, 'low', '[]'::jsonb, 'Dec 02, 11:00 am', true, false, 'Syngenta Group is an agritech company providing seeds and crop protection products.', 'syngenta.com', null, 'Switzerland', 37, 2000, '10,000+', '$10B+', null, null),
('sup-cj', '001833540', 'CJ Selecta', 'Corn', 'São Paulo, Brazil', 0, 29, 'low', '[]'::jsonb, 'Dec 02, 11:00 am', true, false, 'CJ Selecta is a Brazilian soybean crusher and one of the largest producers of soybean protein concentrate and oil.', 'cjselecta.com.br', null, 'Brazil', 29, 1959, '250-1,000', '$100M-$1B', null, null)
on conflict (id) do nothing;

-- 供应商营业地
insert into public.supplier_locations (supplier_id, country) values
('sup-bunge', 'Argentina'),
('sup-bunge', 'Brazil'),
('sup-bunge', 'United States'),
('sup-bunge', 'Netherlands'),
('sup-bunge', 'Singapore'),
('sup-cargill', 'Argentina'),
('sup-cargill', 'Austria'),
('sup-cargill', 'Australia'),
('sup-cargill', 'Belgium'),
('sup-cargill', 'Brazil'),
('sup-cargill', 'Canada'),
('sup-cargill', 'Chile'),
('sup-cargill', 'China'),
('sup-cargill', 'Colombia'),
('sup-cargill', 'Costa Rica'),
('sup-cargill', 'France'),
('sup-cargill', 'Germany'),
('sup-cargill', 'India'),
('sup-cargill', 'Indonesia'),
('sup-cargill', 'Ireland'),
('sup-cargill', 'Italy'),
('sup-cargill', 'Japan'),
('sup-cargill', 'Malaysia'),
('sup-cargill', 'Mexico'),
('sup-cargill', 'Netherlands'),
('sup-adm', 'United States'),
('sup-adm', 'Brazil'),
('sup-adm', 'Argentina'),
('sup-adm', 'Netherlands'),
('sup-adm', 'Germany'),
('sup-ingredion', 'United States'),
('sup-ingredion', 'Brazil'),
('sup-ingredion', 'Canada'),
('sup-ingredion', 'United Kingdom'),
('sup-ingredion', 'Germany'),
('sup-tate', 'United Kingdom'),
('sup-tate', 'United States'),
('sup-tate', 'France'),
('sup-tate', 'Singapore'),
('sup-syngenta', 'Switzerland'),
('sup-syngenta', 'United States'),
('sup-syngenta', 'Brazil'),
('sup-syngenta', 'China'),
('sup-cj', 'Brazil')
on conflict do nothing;

-- 供应商 NAICS 分类
insert into public.supplier_naics (supplier_id, code, name, level) values
('sup-bunge', '311110', 'Animal Food Manufacturing', 4),
('sup-bunge', '311100', 'Animal Food Manufacturing', 3),
('sup-bunge', '311000', 'Food Manufacturing', 2),
('sup-bunge', '310000', 'Manufacturing', 1),
('sup-bunge', '311119', 'Other Animal Food Manufacturing', 5),
('sup-bunge', '311211', 'Flour Milling', 5),
('sup-bunge', '311210', 'Flour Milling and Malt Manufacturing', 4),
('sup-bunge', '311200', 'Grain and Oilseed Milling', 3),
('sup-bunge', '311611', 'Animal (except Poultry) Slaughtering', 5),
('sup-bunge', '311610', 'Animal Slaughtering and Processing', 4),
('sup-cargill', '311110', 'Animal Food Manufacturing', 4),
('sup-cargill', '311100', 'Animal Food Manufacturing', 3),
('sup-cargill', '311000', 'Food Manufacturing', 2),
('sup-cargill', '310000', 'Manufacturing', 1),
('sup-cargill', '311119', 'Other Animal Food Manufacturing', 5),
('sup-cargill', '311211', 'Flour Milling', 5),
('sup-cargill', '311210', 'Flour Milling and Malt Manufacturing', 4),
('sup-cargill', '311200', 'Grain and Oilseed Milling', 3),
('sup-cargill', '311611', 'Animal (except Poultry) Slaughtering', 5),
('sup-cargill', '311610', 'Animal Slaughtering and Processing', 4),
('sup-adm', '311110', 'Animal Food Manufacturing', 4),
('sup-adm', '311100', 'Animal Food Manufacturing', 3),
('sup-adm', '311000', 'Food Manufacturing', 2),
('sup-adm', '310000', 'Manufacturing', 1),
('sup-adm', '311119', 'Other Animal Food Manufacturing', 5),
('sup-adm', '311211', 'Flour Milling', 5),
('sup-adm', '311210', 'Flour Milling and Malt Manufacturing', 4),
('sup-adm', '311200', 'Grain and Oilseed Milling', 3),
('sup-adm', '311611', 'Animal (except Poultry) Slaughtering', 5),
('sup-adm', '311610', 'Animal Slaughtering and Processing', 4),
('sup-ingredion', '311110', 'Animal Food Manufacturing', 4),
('sup-ingredion', '311100', 'Animal Food Manufacturing', 3),
('sup-ingredion', '311000', 'Food Manufacturing', 2),
('sup-ingredion', '310000', 'Manufacturing', 1),
('sup-ingredion', '311119', 'Other Animal Food Manufacturing', 5),
('sup-ingredion', '311211', 'Flour Milling', 5),
('sup-ingredion', '311210', 'Flour Milling and Malt Manufacturing', 4),
('sup-ingredion', '311200', 'Grain and Oilseed Milling', 3),
('sup-ingredion', '311611', 'Animal (except Poultry) Slaughtering', 5),
('sup-ingredion', '311610', 'Animal Slaughtering and Processing', 4),
('sup-tate', '311110', 'Animal Food Manufacturing', 4),
('sup-tate', '311100', 'Animal Food Manufacturing', 3),
('sup-tate', '311000', 'Food Manufacturing', 2),
('sup-tate', '310000', 'Manufacturing', 1),
('sup-tate', '311119', 'Other Animal Food Manufacturing', 5),
('sup-tate', '311211', 'Flour Milling', 5),
('sup-tate', '311210', 'Flour Milling and Malt Manufacturing', 4),
('sup-tate', '311200', 'Grain and Oilseed Milling', 3),
('sup-tate', '311611', 'Animal (except Poultry) Slaughtering', 5),
('sup-tate', '311610', 'Animal Slaughtering and Processing', 4),
('sup-syngenta', '311110', 'Animal Food Manufacturing', 4),
('sup-syngenta', '311100', 'Animal Food Manufacturing', 3),
('sup-syngenta', '311000', 'Food Manufacturing', 2),
('sup-syngenta', '310000', 'Manufacturing', 1),
('sup-syngenta', '311119', 'Other Animal Food Manufacturing', 5),
('sup-syngenta', '311211', 'Flour Milling', 5),
('sup-syngenta', '311210', 'Flour Milling and Malt Manufacturing', 4),
('sup-syngenta', '311200', 'Grain and Oilseed Milling', 3),
('sup-syngenta', '311611', 'Animal (except Poultry) Slaughtering', 5),
('sup-syngenta', '311610', 'Animal Slaughtering and Processing', 4),
('sup-cj', '311110', 'Animal Food Manufacturing', 4),
('sup-cj', '311100', 'Animal Food Manufacturing', 3),
('sup-cj', '311000', 'Food Manufacturing', 2),
('sup-cj', '310000', 'Manufacturing', 1),
('sup-cj', '311119', 'Other Animal Food Manufacturing', 5),
('sup-cj', '311211', 'Flour Milling', 5),
('sup-cj', '311210', 'Flour Milling and Malt Manufacturing', 4),
('sup-cj', '311200', 'Grain and Oilseed Milling', 3),
('sup-cj', '311611', 'Animal (except Poultry) Slaughtering', 5),
('sup-cj', '311610', 'Animal Slaughtering and Processing', 4)
on conflict do nothing;

-- 供应商竞品（该表没有自然唯一键，用 NOT EXISTS 保证重复执行不产生重复行）
insert into public.supplier_competitors (supplier_id, name, similarity, momentum, employees, hq)
select * from (values
('sup-bunge', 'Cargill', 0.62, 55, '10,000+', 'United States'),
('sup-bunge', 'ADM', 0.59, 59, '10,000+', 'United States'),
('sup-bunge', 'Ingredion', 0.56, 57, '10,000+', 'Brazil'),
('sup-bunge', 'Tate & Lyle', 0.53, 48, '10,000+', 'United Kingdom'),
('sup-bunge', 'Syngenta', 0.5, 71, '10,000+', 'United States'),
('sup-bunge', 'Viterra', 0.47, 37, '10,000+', 'United States'),
('sup-bunge', 'COFCO', 0.44, 44, '10,000+', 'Brazil'),
('sup-bunge', 'Louis Dreyfus', 0.41, 38, '10,000+', 'United Kingdom'),
('sup-bunge', 'CJ Selecta', 0.38, 46, '10,000+', 'United States'),
('sup-cargill', 'CJ Selecta', 0.61, 29, '250-1,000', 'Brazil'),
('sup-cargill', 'Ingredion', 0.57, 48, '10,000+', 'United States'),
('sup-cargill', 'ADM', 0.57, 55, '10,000+', 'United States'),
('sup-cargill', 'Bunge', 0.57, 59, '10,000+', 'United States'),
('sup-cargill', 'Syngenta', 0.54, 37, '1-10', 'Belgium'),
('sup-cargill', 'Tate & Lyle', 0.54, 71, '1,000-10,000', 'United Kingdom'),
('sup-cargill', 'Cargill Grain', 0.53, 62, '10,000+', 'United States'),
('sup-cargill', 'Viterra', 0.52, 44, '10,000+', 'Netherlands'),
('sup-cargill', 'COFCO', 0.51, 38, '10,000+', 'China'),
('sup-cargill', 'Louis Dreyfus', 0.5, 46, '10,000+', 'France'),
('sup-adm', 'Cargill', 0.62, 55, '10,000+', 'United States'),
('sup-adm', 'Bunge', 0.59, 59, '10,000+', 'United States'),
('sup-adm', 'Ingredion', 0.56, 57, '10,000+', 'Brazil'),
('sup-adm', 'Tate & Lyle', 0.53, 48, '10,000+', 'United Kingdom'),
('sup-adm', 'Syngenta', 0.5, 71, '10,000+', 'United States'),
('sup-adm', 'Viterra', 0.47, 37, '10,000+', 'United States'),
('sup-adm', 'COFCO', 0.44, 44, '10,000+', 'Brazil'),
('sup-adm', 'Louis Dreyfus', 0.41, 38, '10,000+', 'United Kingdom'),
('sup-adm', 'CJ Selecta', 0.38, 46, '10,000+', 'United States'),
('sup-ingredion', 'Cargill', 0.62, 55, '10,000+', 'United States'),
('sup-ingredion', 'ADM', 0.59, 59, '10,000+', 'United States'),
('sup-ingredion', 'Bunge', 0.56, 57, '10,000+', 'Brazil'),
('sup-ingredion', 'Tate & Lyle', 0.53, 48, '10,000+', 'United Kingdom'),
('sup-ingredion', 'Syngenta', 0.5, 71, '10,000+', 'United States'),
('sup-ingredion', 'Viterra', 0.47, 37, '10,000+', 'United States'),
('sup-ingredion', 'COFCO', 0.44, 44, '10,000+', 'Brazil'),
('sup-ingredion', 'Louis Dreyfus', 0.41, 38, '10,000+', 'United Kingdom'),
('sup-ingredion', 'CJ Selecta', 0.38, 46, '10,000+', 'United States'),
('sup-tate', 'Cargill', 0.62, 55, '10,000+', 'United States'),
('sup-tate', 'ADM', 0.59, 59, '10,000+', 'United States'),
('sup-tate', 'Bunge', 0.56, 57, '10,000+', 'Brazil'),
('sup-tate', 'Ingredion', 0.53, 48, '10,000+', 'United Kingdom'),
('sup-tate', 'Syngenta', 0.5, 71, '10,000+', 'United States'),
('sup-tate', 'Viterra', 0.47, 37, '10,000+', 'United States'),
('sup-tate', 'COFCO', 0.44, 44, '10,000+', 'Brazil'),
('sup-tate', 'Louis Dreyfus', 0.41, 38, '10,000+', 'United Kingdom'),
('sup-tate', 'CJ Selecta', 0.38, 46, '10,000+', 'United States'),
('sup-syngenta', 'Cargill', 0.62, 55, '10,000+', 'United States'),
('sup-syngenta', 'ADM', 0.59, 59, '10,000+', 'United States'),
('sup-syngenta', 'Bunge', 0.56, 57, '10,000+', 'Brazil'),
('sup-syngenta', 'Ingredion', 0.53, 48, '10,000+', 'United Kingdom'),
('sup-syngenta', 'Tate & Lyle', 0.5, 71, '10,000+', 'United States'),
('sup-syngenta', 'Viterra', 0.47, 37, '10,000+', 'United States'),
('sup-syngenta', 'COFCO', 0.44, 44, '10,000+', 'Brazil'),
('sup-syngenta', 'Louis Dreyfus', 0.41, 38, '10,000+', 'United Kingdom'),
('sup-syngenta', 'CJ Selecta', 0.38, 46, '10,000+', 'United States'),
('sup-cj', 'Cargill', 0.62, 55, '10,000+', 'United States'),
('sup-cj', 'ADM', 0.59, 59, '10,000+', 'United States'),
('sup-cj', 'Bunge', 0.56, 57, '10,000+', 'Brazil'),
('sup-cj', 'Ingredion', 0.53, 48, '10,000+', 'United Kingdom'),
('sup-cj', 'Tate & Lyle', 0.5, 71, '10,000+', 'United States'),
('sup-cj', 'Syngenta', 0.47, 37, '10,000+', 'United States'),
('sup-cj', 'Viterra', 0.44, 44, '10,000+', 'Brazil'),
('sup-cj', 'COFCO', 0.41, 38, '10,000+', 'United Kingdom'),
('sup-cj', 'Louis Dreyfus', 0.38, 46, '10,000+', 'United States')
) as v(supplier_id, name, similarity, momentum, employees, hq)
where not exists (
  select 1 from public.supplier_competitors c
  where c.supplier_id = v.supplier_id and c.name = v.name
);

-- 风险因子
insert into public.risk_factors (id, name, sort) values
('f-0', 'Events', 0),
('f-1', 'Financial', 1),
('f-2', 'Sanctions', 2),
('f-3', 'AMES', 3),
('f-4', 'Geopolitical', 4),
('f-5', 'ESG', 5),
('f-6', 'Cyber', 6),
('f-7', 'Labor', 7),
('f-8', 'Litigation', 8),
('f-9', 'Regulatory', 9),
('f-10', 'Ownership', 10),
('f-11', 'Operational', 11)
on conflict (id) do nothing;

insert into public.risk_factor_scores (factor_id, high, med_high, med, low, unrated) values
('f-0', 0, 0, 0, 0, 10),
('f-1', 1, 2, 4, 5, 2),
('f-2', 2, 1, 5, 4, 2),
('f-3', 0, 1, 3, 8, 2),
('f-4', 0, 1, 3, 8, 2),
('f-5', 0, 1, 3, 8, 2),
('f-6', 0, 1, 3, 8, 2),
('f-7', 0, 1, 3, 8, 2),
('f-8', 0, 1, 3, 8, 2),
('f-9', 0, 1, 3, 8, 2),
('f-10', 0, 1, 3, 8, 2),
('f-11', 0, 1, 3, 8, 2)
on conflict (factor_id) do nothing;

-- 思想领导力
insert into public.thought_items (id, title, summary, type, source, published_at, category, thumb) values
('t1', 'The Procurement Beige Book', 'Beroe is glad to introduce The Procurement Beige Book, which provides a snapshot of current conditions prevailing in each of your categories. The summary will tell you whether the current conditions are favorable, unfavorable or neutral.', 'Special Report', 'Beroe', '18 Nov, 2026', 'Reports', 'beige'),
('t2', 'Category Forecast 2026', 'The report discusses the category forecasts for 2026', 'Report', 'Beroe', '18 Mar, 2026', 'Reports', 'bowling'),
('t3', 'Category Forecast 2025', 'The report discusses the category forecasts for 2025', 'Report', 'Beroe', '05 Feb, 2025', 'Reports', 'bowling'),
('t4', 'Category Forecast 2024', 'The report discusses the category forecasts for 2024', 'Report', 'Beroe', '19 Jan, 2024', 'Reports', 'bowling'),
('t5', 'Category Forecast 2023', 'Beroe is releasing the Category Forecast for the year 2023. The analysis show what Procurement teams can expect in the next 12 months or so.', 'Report', 'Beroe', '12 Jan, 2023', 'Reports', 'bowling'),
('t6', 'Procurement Awards 2025', 'Celebrating the teams raising the bar for sourcing excellence this year.', 'Espresso Live Event', 'Beroe', '30 Oct, 2025', 'Espresso Live Events', 'award')
on conflict (id) do nothing;

-- RFx 问卷模板（Grains and Cereals）
insert into public.rfp_templates (id, name, scope, intro, business_need, geographic_scope, sections) values
('grains-cereals', 'RFx Questionnaire – Grains and Cereals', 'Grains & Cereals', '<XXX> engaged primarily in <insert primary/secondary business lines> is planning to engage with a grain and cereal supplier to enhance the efficiency of its operations and increase profitability.', 'The company is revisiting the preferred supplier list for the category with the aim of reducing the number of chosen suppliers from 45 to 30.', 'Global', '[{"id":"general","title":"General information: supplier details","questions":[{"id":"g1","text":"Supplier name"},{"id":"g2","text":"Head office address"},{"id":"g3","text":"Regional office address"},{"id":"g4","text":"Company website"},{"id":"g5","text":"Year founded"},{"id":"g6","text":"Revenues (global, by region, and service line)"},{"id":"g7","text":"Product details"},{"id":"g8","text":"Regional capabilities (level of coverage by region and country)"},{"id":"g9","text":"Indicate the number of permanent employees by region (North America, Europe, APAC, LATAM)"}]},{"id":"references","title":"Client references and market position","questions":[{"id":"r1","text":"Please provide three active client references outside of our company for which your organization supplies grains and cereals (company name, length of relationship, address, contact name, contact details, email)."},{"id":"r2","text":"What percentage of your revenue do these clients comprise?"},{"id":"r3","text":"Who do you consider to be your largest competitors? What is your competitive advantage compared to them?"},{"id":"r4","text":"In which factory locations is the soybean processing carried out? What are the SOPs followed in the factories?"}]},{"id":"cost","title":"Cost reduction","questions":[{"id":"c1","text":"Please state your standard rates offered for soybean, long grain rice, parboiled rice, basmati rice, raw rice, fragrant rice, jasmine rice, brown rice, red rice, broken rice, feed grade rice, organic rice, rice flour, corn flour, barley and other products."},{"id":"c2","text":"Please specify standard rates based on export to Asia, Europe, Africa, Middle East, Australia, and North America."},{"id":"c3","text":"Please state the specific discounts for all grades of soybean, soft rice, each variety of rice, corn, barley etc. in your product portfolio."},{"id":"c4","text":"Please specify discounts for various spend thresholds."},{"id":"c5","text":"What are the typical taxes charged on the rates?"},{"id":"c6","text":"What are your policies regarding price changes (seasonal fluctuations, unprecedented fluctuations)?"},{"id":"c7","text":"Do you have any additional costs associated for quality checks?"},{"id":"c8","text":"Do you offer any discounts for varied term contracts?"}]},{"id":"innovation","title":"Innovation","questions":[{"id":"i1","text":"Do you supply any other feed alternative to grains such as corn, wheat and sorghum?"},{"id":"i2","text":"If you answered YES to the question above, list the commodities offered."},{"id":"i3","text":"Please specify the feed grade varieties offered."},{"id":"i4","text":"What is your strategy to stay on top of your competitors that supply grains/cereals? Do you have more varieties specific to other end uses such as bakery, industrial use, frozen products etc.?"},{"id":"i5","text":"Is your packaging in-house or is it outsourced to third party/co-packers?"},{"id":"i6","text":"Do you have any in-house R&D/product innovation center for your products? Do you outsource any R&D/technical product innovation activities?"},{"id":"i7","text":"Do you have any recent product-based innovation (technological, functional, etc.) for grains/cereals?"},{"id":"i8","text":"Are you in the process of achieving any quality certifications for your products?"}]},{"id":"quality","title":"Quality assurance","questions":[{"id":"q1","text":"What are the quality certifications and phyto-sanitary certifications you hold? Does it include purity checks also?"},{"id":"q2","text":"What are the various quality checks carried out? Does it involve Fusarium toxins or fungal testing?"},{"id":"q3","text":"Are you vertically integrated?"},{"id":"q4","text":"If answered YES, do you undertake crop quality surveys and meet farmers?"},{"id":"q5","text":"How many farmers are you associated with?"},{"id":"q6","text":"Do you recycle the waste water from your processing plants? What is your common effluent management practice?"},{"id":"q7","text":"Are you planning to invest on/incorporate traceability processes/transparent supply chain for grains? Do you provide Certificate of Origin (COO)?"},{"id":"q8","text":"How do you ensure the avoidance of cross-contamination of organic production lines and conventional production lines?"},{"id":"q9","text":"Have you undertaken any sustainability initiatives? Does the processing techniques used leave carbon footprint?"},{"id":"q10","text":"What has been your data output for grain moisture meter?"},{"id":"q11","text":"How is the transportation of grains carried out? What are the precautionary measures taken to avoid any losses?"},{"id":"q12","text":"What method is used for drying of grains?"},{"id":"q13","text":"What is your average rejection rate per shipment, and how do you handle rejected lots?"}]},{"id":"delivery","title":"Material delivery","questions":[{"id":"d1","text":"What is the lead time to deliver grains in Asia, North America and Europe?"},{"id":"d2","text":"Is the average lead time same for all your buyers?"},{"id":"d3","text":"Do you sub-contract the transportation, logistics or warehousing? (YES/NO)"},{"id":"d4","text":"If answered YES, to whom is the sub-contracting done?"},{"id":"d5","text":"Do you have prior experience working with a company of a similar size?"},{"id":"d6","text":"Do you offer any warehousing service for the buyer?"},{"id":"d7","text":"Can you provide a dedicated global account manager for our company?"},{"id":"d8","text":"Do you provide the necessary customs clearance documents required at ports usually or does the buyer need to handle that?"},{"id":"d9","text":"Can you handle any urgent requests/deliveries? What is the least lead time to deliver grains in case of an urgent request?"},{"id":"d10","text":"What is your minimum order quantity?"},{"id":"d11","text":"What is the average inventory in your warehouse at any point of time?"},{"id":"d12","text":"What is the average annual quantity you supply in a year?"},{"id":"d13","text":"Is there an upper limit to the quantity you can supply to us in a year?"},{"id":"d14","text":"Is there any clearance charges that the buyer might have to handle during transportation?"},{"id":"d15","text":"Please specify the local sales offices that you have in each country."},{"id":"d16","text":"What are your standard payment terms (advance, net days, letter of credit)?"}]},{"id":"regulatory","title":"Assurance and regulatory","questions":[{"id":"a1","text":"In which factory locations is the grain processing carried out? What are the SOPs followed in the factories?"},{"id":"a2","text":"Do you undertake forex hedging for exports?"},{"id":"a3","text":"How often and in what circumstances have the delivery of grains and cereals been delayed to buyers?"},{"id":"a4","text":"What are the health and safety measures taken for the workers employed in the grain/cereal handling/processing?"}]},{"id":"crisis","title":"Questions specific to COVID-19 and Ukraine crisis","questions":[{"id":"x1","text":"How is your organization dealing with material movement disruptions, amid COVID times?"},{"id":"x2","text":"Is there any shortage of supply the organization is facing?"},{"id":"x3","text":"Please confirm your organization''s compliance with COVID safety measures."},{"id":"x4","text":"Please mention any additional charges incurred for delivery of grains to client site."},{"id":"x5","text":"For any shortage in supply, how do you plan to manage contracted shipments?"},{"id":"x6","text":"Are you willing to be flexible in payment terms? If yes, please specify the payment practices adopted during the pandemic."},{"id":"x7","text":"Are you facing any shortage of labor for processing of grains? What measures are being taken to tackle it?"},{"id":"x8","text":"Has the cost of grain production faced any hike post COVID-19? How much has it impacted the pricing?"},{"id":"x9","text":"What is the expected lead time currently for grain shipments?"},{"id":"x10","text":"Have any of your employees tested COVID positive recently? What safety measures are being undertaken to ensure the facility is sanitized?"},{"id":"x11","text":"Are you facing any discrepancy in supply chain due to Russia Ukraine crisis?"},{"id":"x12","text":"Are you facing any issues while delivering shipments to Europe?"},{"id":"x13","text":"What is your percentage of grain and cereal supply share from Ukraine and Russia?"},{"id":"x14","text":"Has the shipment cost to European countries increased post Russia Ukraine crisis?"},{"id":"x15","text":"How many processing facilities do you have in Russia and Ukraine? What is the current inventory levels in these facilities?"},{"id":"x16","text":"Can you provide the percentage of delay in shipments caused either due to COVID-19 or Russia Ukraine crisis?"}]}]'::jsonb)
on conflict (id) do nothing;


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
