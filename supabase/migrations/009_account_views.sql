-- ============================================================
-- Advezo — Migration 009: Visualizações de contas (Epic 10)
-- ============================================================

create table public.account_views (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name         text not null,
  account_ids  uuid[] not null default '{}',
  columns      text[] not null default '{"spend","impressions","clicks","ctr","cpc"}',
  created_by   uuid references auth.users(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on table public.account_views is 'Visualizações personalizadas de contas de anúncios do gestor';

create index idx_account_views_workspace on public.account_views(workspace_id, created_at);

alter table public.account_views enable row level security;

create policy "account_views_super_admin_all" on public.account_views
  for all using (is_super_admin());

create policy "account_views_owner_workspace" on public.account_views
  for all
  using  (workspace_id = get_user_workspace_id())
  with check (workspace_id = get_user_workspace_id());
