-- ============================================================
-- Advezo — Migration 003: Integração Ads (Epic 3)
-- - Adiciona colunas de token à ad_accounts
-- - Cria: campaigns, campaign_stats, sync_errors
-- ============================================================

-- ──────────────────────────────────────
-- Token e dados de conta em ad_accounts
-- ──────────────────────────────────────
alter table public.ad_accounts
  add column access_token_enc  text,
  add column refresh_token_enc text,
  add column token_scope        text,
  add column account_currency   text,
  add column account_timezone   text,
  add column monthly_spend      numeric(15,2),
  add column monthly_budget     numeric(15,2);

-- ──────────────────────────────────────
-- CAMPANHAS
-- ──────────────────────────────────────
create table public.campaigns (
  id                uuid primary key default gen_random_uuid(),
  ad_account_id     uuid not null references public.ad_accounts(id) on delete cascade,
  workspace_id      uuid not null references public.workspaces(id) on delete cascade,
  external_id       text not null,
  name              text not null,
  status            text not null default 'unknown'
                    check (status in ('active','paused','archived','deleted','unknown')),
  objective         text,
  daily_budget      numeric(15,2),
  lifetime_budget   numeric(15,2),
  start_date        date,
  end_date          date,
  platform          text not null check (platform in ('meta','google')),
  platform_data     jsonb,
  last_synced_at    timestamptz,
  created_at        timestamptz not null default now(),
  unique (ad_account_id, external_id)
);
comment on table public.campaigns is 'Campanhas sincronizadas das plataformas de ads';

create index idx_campaigns_ad_account_id on public.campaigns(ad_account_id);
create index idx_campaigns_workspace_id  on public.campaigns(workspace_id);

-- ──────────────────────────────────────
-- STATS DIÁRIOS
-- ──────────────────────────────────────
create table public.campaign_stats (
  id            uuid primary key default gen_random_uuid(),
  campaign_id   uuid not null references public.campaigns(id) on delete cascade,
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  stat_date     date not null,
  spend         numeric(15,2) not null default 0,
  impressions   bigint not null default 0,
  clicks        bigint not null default 0,
  conversions   bigint not null default 0,
  platform_data jsonb,
  created_at    timestamptz not null default now(),
  unique (campaign_id, stat_date)
);
comment on table public.campaign_stats is 'Métricas diárias por campanha';

create index idx_campaign_stats_campaign_id on public.campaign_stats(campaign_id);
create index idx_campaign_stats_workspace_id on public.campaign_stats(workspace_id);
create index idx_campaign_stats_stat_date on public.campaign_stats(stat_date);

-- ──────────────────────────────────────
-- ERROS DE SYNC
-- ──────────────────────────────────────
create table public.sync_errors (
  id              uuid primary key default gen_random_uuid(),
  ad_account_id   uuid not null references public.ad_accounts(id) on delete cascade,
  workspace_id    uuid not null references public.workspaces(id) on delete cascade,
  error_type      text not null
                  check (error_type in ('token_expired','quota_exceeded','account_suspended','permission_denied','network_error','unknown')),
  error_message   text,
  raw_error       jsonb,
  synced_at       timestamptz not null default now()
);
comment on table public.sync_errors is 'Histórico de erros de sincronização por conta';

create index idx_sync_errors_ad_account_id on public.sync_errors(ad_account_id);

-- ──────────────────────────────────────
-- RLS
-- ──────────────────────────────────────
alter table public.campaigns      enable row level security;
alter table public.campaign_stats enable row level security;
alter table public.sync_errors    enable row level security;

-- campaigns
create policy "campaigns_super_admin_all" on public.campaigns for all using (is_super_admin());
create policy "campaigns_owner_workspace"  on public.campaigns for all
  using  (workspace_id = get_user_workspace_id())
  with check (workspace_id = get_user_workspace_id());

-- campaign_stats
create policy "campaign_stats_super_admin_all" on public.campaign_stats for all using (is_super_admin());
create policy "campaign_stats_owner_workspace"  on public.campaign_stats for all
  using  (workspace_id = get_user_workspace_id())
  with check (workspace_id = get_user_workspace_id());

-- sync_errors — read-only para owners
create policy "sync_errors_super_admin_all" on public.sync_errors for all using (is_super_admin());
create policy "sync_errors_owner_read"      on public.sync_errors for select
  using (workspace_id = get_user_workspace_id());
