-- ============================================================
-- Advezo — Migration 008: Análise com IA (Epic 8)
-- ============================================================

create table public.ai_analyses (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.clients(id) on delete cascade,
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  analysis      text not null,
  model         text not null,
  input_tokens  integer,
  output_tokens integer,
  created_by    uuid references auth.users(id),
  created_at    timestamptz not null default now()
);
comment on table public.ai_analyses is 'Histórico de análises de campanhas geradas por IA por cliente';

create index idx_ai_analyses_client_id   on public.ai_analyses(client_id);
create index idx_ai_analyses_workspace   on public.ai_analyses(workspace_id, created_at desc);

alter table public.ai_analyses enable row level security;

create policy "ai_analyses_super_admin_all" on public.ai_analyses
  for all using (is_super_admin());

create policy "ai_analyses_owner_workspace" on public.ai_analyses
  for all
  using  (workspace_id = get_user_workspace_id())
  with check (workspace_id = get_user_workspace_id());
