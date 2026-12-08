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
