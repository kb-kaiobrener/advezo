-- ─── Pixel configs per client (Meta Conversions API) ─────────────────────────

create table public.pixel_configs (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id    uuid not null references public.clients(id) on delete cascade,
  pixel_id     text not null,
  access_token_enc text not null,  -- AES-256-GCM via encryptToken
  test_event_code  text,           -- optional test event code for validation
  enabled      boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (client_id)
);

alter table public.pixel_configs enable row level security;

create policy "workspace members manage pixel_configs"
  on public.pixel_configs for all
  using (is_super_admin() or workspace_id = get_user_workspace_id())
  with check (is_super_admin() or workspace_id = get_user_workspace_id());

-- ─── Lead tracking links (short-links → WhatsApp redirect) ───────────────────

create table public.lead_tracking_links (
  id             uuid primary key default gen_random_uuid(),
  workspace_id   uuid not null references public.workspaces(id) on delete cascade,
  client_id      uuid not null references public.clients(id) on delete cascade,
  ad_account_id  uuid references public.ad_accounts(id) on delete set null,
  label          text,
  whatsapp_phone text not null,         -- E.164 without +, e.g. 5511999998888
  whatsapp_message text,               -- pre-filled message text
  utm_source     text default 'meta',
  utm_medium     text default 'cpc',
  utm_campaign   text,
  utm_content    text,
  short_code     text unique not null
    default substring(replace(gen_random_uuid()::text, '-', ''), 1, 8),
  created_by     uuid references auth.users(id),
  created_at     timestamptz not null default now()
);

alter table public.lead_tracking_links enable row level security;

create policy "workspace members manage lead_tracking_links"
  on public.lead_tracking_links for all
  using (is_super_admin() or workspace_id = get_user_workspace_id())
  with check (is_super_admin() or workspace_id = get_user_workspace_id());

-- ─── Lead events (one row per captured lead) ──────────────────────────────────

create table public.lead_events (
  id               uuid primary key default gen_random_uuid(),
  link_id          uuid references public.lead_tracking_links(id) on delete set null,
  workspace_id     uuid not null,
  client_id        uuid,
  source           text not null default 'other'
    check (source in ('meta', 'google', 'other')),
  utm_source       text,
  utm_medium       text,
  utm_campaign     text,
  utm_content      text,
  utm_term         text,
  ctwa_clid        text,    -- Click to WhatsApp Ads click ID
  fbclid           text,
  gclid            text,
  ip_address       text,
  user_agent       text,
  conversions_api_event_id  text,
  conversions_api_sent_at   timestamptz,
  created_at       timestamptz not null default now()
);

alter table public.lead_events enable row level security;

create policy "workspace members view lead_events"
  on public.lead_events for select
  using (is_super_admin() or workspace_id = get_user_workspace_id());

-- Index for dashboard queries
create index on public.lead_events (workspace_id, created_at desc);
create index on public.lead_events (client_id, created_at desc);
