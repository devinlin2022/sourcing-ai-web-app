-- =====================================================================
-- Sourcing AI · Supabase 初始化 SQL（第 1 步，先执行这个文件）
-- 在 Supabase 控制台 → SQL Editor 里整段粘贴执行即可。
-- 执行顺序：01_schema.sql → 02_rls_policies.sql → 03_seed.sql（可选）
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- 枚举 ----------
drop type if exists public.plan_tier cascade;
drop type if exists public.risk_level cascade;
drop type if exists public.rfp_status cascade;
create type public.plan_tier as enum ('trial', 'basic', 'pro', 'enterprise');
create type public.risk_level as enum ('high', 'med_high', 'med', 'low', 'unrated');
create type public.rfp_status as enum ('draft', 'sent', 'received', 'scored');

-- ---------- 套餐与功能放权 ----------
drop table if exists public.plan_features cascade;
create table public.plan_features (
  plan        public.plan_tier not null,
  feature_key text not null,
  primary key (plan, feature_key)
);

drop table if exists public.profiles cascade;
create table public.profiles (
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
drop table if exists public.reports cascade;
drop table if exists public.advisories cascade;
drop table if exists public.categories cascade;
create table public.categories (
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

create table public.advisories (
  id           text primary key,
  category_id  text not null references public.categories (id) on delete cascade,
  kind         text not null check (kind in ('advisory', 'news')),
  title        text not null,
  summary      text,
  source       text,
  published_at date not null default current_date
);

create table public.reports (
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
drop table if exists public.supplier_competitors cascade;
drop table if exists public.supplier_naics cascade;
drop table if exists public.supplier_locations cascade;
drop table if exists public.shortlist cascade;
drop table if exists public.suppliers cascade;
create table public.suppliers (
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

create table public.supplier_locations (
  supplier_id text not null references public.suppliers (id) on delete cascade,
  country     text not null,
  primary key (supplier_id, country)
);
create table public.supplier_naics (
  supplier_id text not null references public.suppliers (id) on delete cascade,
  code        text not null,
  name        text not null,
  level       int not null,
  primary key (supplier_id, code, level)
);
create table public.supplier_competitors (
  id          bigserial primary key,
  supplier_id text not null references public.suppliers (id) on delete cascade,
  name        text not null,
  similarity  numeric(4,2) not null,
  momentum    int,
  employees   text,
  hq          text
);

-- ---------- 风险因子 ----------
drop table if exists public.risk_factor_scores cascade;
drop table if exists public.risk_factors cascade;
create table public.risk_factors (
  id   text primary key,
  name text not null unique,
  sort int not null default 0
);
create table public.risk_factor_scores (
  factor_id text not null references public.risk_factors (id) on delete cascade,
  high      int not null default 0,
  med_high  int not null default 0,
  med       int not null default 0,
  low       int not null default 0,
  unrated   int not null default 0,
  primary key (factor_id)
);

-- ---------- 用户私有数据 ----------
drop table if exists public.benchmarks cascade;
create table public.benchmarks (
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

drop table if exists public.discovery_jobs cascade;
create table public.discovery_jobs (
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

drop table if exists public.shortlist cascade;
create table public.shortlist (
  id          text primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  supplier_id text not null references public.suppliers (id) on delete cascade,
  category_id text not null references public.categories (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (user_id, supplier_id)
);

drop table if exists public.thought_items cascade;
create table public.thought_items (
  id           text primary key,
  title        text not null,
  summary      text,
  type         text,
  source       text,
  published_at text,
  category     text,
  thumb        text not null default 'bowling' check (thumb in ('bowling', 'beige', 'award'))
);

drop table if exists public.rfp_sessions cascade;
drop table if exists public.rfp_templates cascade;
create table public.rfp_templates (
  id               text primary key,
  name             text not null,
  scope            text,
  intro            text,
  business_need    text,
  geographic_scope text,
  sections         jsonb not null default '[]'::jsonb
);
create table public.rfp_sessions (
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
create index idx_rfp_sessions_user_cat on public.rfp_sessions (user_id, category_id);
create index idx_shortlist_user on public.shortlist (user_id);
create index idx_suppliers_name on public.suppliers (lower(name));
