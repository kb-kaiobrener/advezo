-- ============================================================
-- Advezo — Migration 002: Contas de Anúncios (Epic 2 / E2-S4)
-- Tabela: ad_accounts
-- Tokens OAuth serão armazenados via Vault em E3
-- ============================================================

create table public.ad_accounts (
  id                   uuid primary key default gen_random_uuid(),
  client_id            uuid not null references public.clients(id) on delete cascade,
  workspace_id         uuid not null references public.workspaces(id) on delete cascade,
  platform             text not null check (platform in ('meta', 'google')),
  external_account_id  text not null,
  account_name         text not null,
  status               text not null default 'pending'
                       check (status in ('active', 'expired', 'error', 'pending', 'disconnected')),
  last_synced_at       timestamptz,
  last_error           text,
  last_error_type      text,
  token_expires_at     timestamptz,
  created_at           timestamptz not null default now(),
  unique (workspace_id, platform, external_account_id)
);

comment on table public.ad_accounts is 'Contas de Meta Ads e Google Ads vinculadas a clientes';

create index idx_ad_accounts_client_id
  on public.ad_accounts(client_id);

create index idx_ad_accounts_workspace_id
  on public.ad_accounts(workspace_id);

-- ──────────────────────────────────────
-- RLS
-- ──────────────────────────────────────

alter table public.ad_accounts enable row level security;

-- Super Admin: acesso total
create policy "ad_accounts_super_admin_all"
  on public.ad_accounts
  for all
  using (is_super_admin())
  with check (is_super_admin());

-- Owner: acesso apenas ao próprio workspace
create policy "ad_accounts_owner_workspace"
  on public.ad_accounts
  for all
  using (workspace_id = get_user_workspace_id())
  with check (workspace_id = get_user_workspace_id());

-- Client: leitura das suas próprias contas
create policy "ad_accounts_client_read"
  on public.ad_accounts
  for select
  using (
    client_id in (
      select id from public.clients where auth_user_id = auth.uid()
    )
  );
