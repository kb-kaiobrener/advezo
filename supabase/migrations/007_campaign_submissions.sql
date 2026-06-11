-- ============================================================
-- Advezo — Migration 007: Criação de campanhas (Epic 9)
-- ============================================================

-- ──────────────────────────────────────
-- SUBMISSÕES DE CAMPANHA
-- ──────────────────────────────────────
create table public.campaign_submissions (
  id                   uuid primary key default gen_random_uuid(),
  workspace_id         uuid not null references public.workspaces(id) on delete cascade,
  client_id            uuid not null references public.clients(id) on delete cascade,
  ad_account_id        uuid not null references public.ad_accounts(id) on delete cascade,
  platform             text not null check (platform in ('meta','google')),

  -- Full wizard config snapshot (platform-specific)
  config               jsonb not null default '{}',

  -- Publication lifecycle
  status               text not null default 'draft'
                       check (status in ('draft','pending','published','error')),
  external_campaign_id text,     -- ID returned by the platform after successful publish
  publish_error        text,
  published_at         timestamptz,

  created_by           uuid references auth.users(id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
comment on table public.campaign_submissions is 'Campanhas criadas pelo sistema Advezo e publicadas via API';

create index idx_campaign_submissions_workspace on public.campaign_submissions(workspace_id);
create index idx_campaign_submissions_client    on public.campaign_submissions(client_id);
create index idx_campaign_submissions_status    on public.campaign_submissions(workspace_id, status);

-- ──────────────────────────────────────
-- CRIATIVOS DA CAMPANHA
-- ──────────────────────────────────────
create table public.campaign_creatives (
  id               uuid primary key default gen_random_uuid(),
  submission_id    uuid not null references public.campaign_submissions(id) on delete cascade,
  workspace_id     uuid not null references public.workspaces(id) on delete cascade,
  storage_path     text not null,   -- path in Supabase Storage bucket "campaign-creatives"
  file_name        text not null,
  file_type        text not null check (file_type in ('image','video')),
  mime_type        text not null,
  file_size_bytes  bigint,
  external_id      text,            -- hash/id returned by the platform after upload
  created_at       timestamptz not null default now()
);
comment on table public.campaign_creatives is 'Criativos (imagens/vídeos) vinculados a uma submissão de campanha';

create index idx_campaign_creatives_submission on public.campaign_creatives(submission_id);

-- ──────────────────────────────────────
-- RLS
-- ──────────────────────────────────────
alter table public.campaign_submissions enable row level security;
alter table public.campaign_creatives    enable row level security;

-- campaign_submissions
create policy "campaign_submissions_super_admin_all" on public.campaign_submissions
  for all using (is_super_admin());

create policy "campaign_submissions_owner_workspace" on public.campaign_submissions
  for all
  using  (workspace_id = get_user_workspace_id())
  with check (workspace_id = get_user_workspace_id());

-- campaign_creatives
create policy "campaign_creatives_super_admin_all" on public.campaign_creatives
  for all using (is_super_admin());

create policy "campaign_creatives_owner_workspace" on public.campaign_creatives
  for all
  using  (workspace_id = get_user_workspace_id())
  with check (workspace_id = get_user_workspace_id());
