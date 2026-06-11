-- ============================================================
-- Advezo — Migration 004: Grupos de anúncios (Epic 4)
-- - Cria: ad_groups
-- ============================================================

create table public.ad_groups (
  id                  uuid primary key default gen_random_uuid(),
  campaign_id         uuid not null references public.campaigns(id) on delete cascade,
  workspace_id        uuid not null references public.workspaces(id) on delete cascade,
  external_id         text not null,
  name                text not null,
  status              text not null default 'unknown'
                      check (status in ('active','paused','removed','unknown')),
  default_cpc_micros  bigint,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (campaign_id, external_id)
);
comment on table public.ad_groups is 'Grupos de anúncios sincronizados do Google Ads';

create index idx_ad_groups_campaign_id   on public.ad_groups(campaign_id);
create index idx_ad_groups_workspace_id  on public.ad_groups(workspace_id);

alter table public.ad_groups enable row level security;

create policy "ad_groups_super_admin_all" on public.ad_groups for all using (is_super_admin());
create policy "ad_groups_owner_workspace" on public.ad_groups for all
  using  (workspace_id = get_user_workspace_id())
  with check (workspace_id = get_user_workspace_id());
