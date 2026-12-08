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
