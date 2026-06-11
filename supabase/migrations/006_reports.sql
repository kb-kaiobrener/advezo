-- ============================================================
-- Advezo — Migration 006: Relatórios (Epic 6)
-- ============================================================

create table public.reports (
  id               uuid primary key default gen_random_uuid(),
  workspace_id     uuid not null references public.workspaces(id) on delete cascade,
  client_id        uuid not null references public.clients(id) on delete cascade,
  title            text not null,
  period_start     date not null,
  period_end       date not null,
  platforms        text[] not null default '{}',
  -- status flow: draft → in_review → approved → published
  status           text not null default 'draft'
                   check (status in ('draft','in_review','approved','published')),
  metrics_snapshot jsonb,      -- frozen metrics at generation time
  notes            text,       -- gestor notes visible to client after publishing
  created_by       uuid references auth.users(id),
  approved_by      uuid references auth.users(id),
  published_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
comment on table public.reports is 'Relatórios por cliente com fluxo de aprovação';

create index idx_reports_workspace_id on public.reports(workspace_id);
create index idx_reports_client_id    on public.reports(client_id);
create index idx_reports_status       on public.reports(workspace_id, status);

alter table public.reports enable row level security;

-- super_admin: all
create policy "reports_super_admin_all" on public.reports
  for all using (is_super_admin());

-- owner: all reports in own workspace
create policy "reports_owner_workspace" on public.reports
  for all
  using  (workspace_id = get_user_workspace_id())
  with check (workspace_id = get_user_workspace_id());

-- client: can only read published reports for their own client record
create policy "reports_client_read_published" on public.reports
  for select
  using (
    status = 'published'
    and exists (
      select 1 from public.clients c
      where c.id = reports.client_id
        and c.auth_user_id = auth.uid()
    )
  );
