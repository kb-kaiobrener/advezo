-- ============================================================
-- Advezo — Migration 005: Alertas de verbas (Epic 5)
-- - Cria: alert_configs, alert_events
-- ============================================================

-- ──────────────────────────────────────
-- CONFIGURAÇÕES DE ALERTAS POR CONTA
-- ──────────────────────────────────────
create table public.alert_configs (
  id                        uuid primary key default gen_random_uuid(),
  ad_account_id             uuid not null unique references public.ad_accounts(id) on delete cascade,
  workspace_id              uuid not null references public.workspaces(id) on delete cascade,
  spend_pct_thresholds      integer[] not null default '{80,90,100}',
  inactive_days_threshold   integer not null default 7,
  enabled                   boolean not null default true,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);
comment on table public.alert_configs is 'Configuração de alertas por conta de anúncio';

create index idx_alert_configs_workspace_id on public.alert_configs(workspace_id);

alter table public.alert_configs enable row level security;

create policy "alert_configs_super_admin_all" on public.alert_configs for all using (is_super_admin());
create policy "alert_configs_owner_workspace" on public.alert_configs for all
  using  (workspace_id = get_user_workspace_id())
  with check (workspace_id = get_user_workspace_id());

-- ──────────────────────────────────────
-- EVENTOS DE ALERTA DISPARADOS
-- ──────────────────────────────────────
create table public.alert_events (
  id                uuid primary key default gen_random_uuid(),
  ad_account_id     uuid not null references public.ad_accounts(id) on delete cascade,
  workspace_id      uuid not null references public.workspaces(id) on delete cascade,
  -- type: spend_threshold | inactive | token_expiring | error
  type              text not null,
  payload           jsonb,          -- e.g. {threshold_pct: 80, current_pct: 83, period: "2026-06"}
  dedup_key         text not null,  -- prevents duplicate alerts; format: "<type>:<account>:<period>"
  acknowledged_at   timestamptz,
  acknowledged_by   uuid references auth.users(id),
  created_at        timestamptz not null default now(),
  unique (ad_account_id, dedup_key)
);
comment on table public.alert_events is 'Alertas disparados por conta de anúncio';

create index idx_alert_events_workspace_id     on public.alert_events(workspace_id);
create index idx_alert_events_acknowledged     on public.alert_events(workspace_id, acknowledged_at)
  where acknowledged_at is null;

alter table public.alert_events enable row level security;

create policy "alert_events_super_admin_all" on public.alert_events for all using (is_super_admin());
create policy "alert_events_owner_read"      on public.alert_events for select
  using (workspace_id = get_user_workspace_id());
create policy "alert_events_owner_ack"       on public.alert_events for update
  using  (workspace_id = get_user_workspace_id())
  with check (workspace_id = get_user_workspace_id());
