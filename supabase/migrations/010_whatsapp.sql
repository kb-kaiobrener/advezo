-- ─── WhatsApp connections per workspace ──────────────────────────────────────

create table public.whatsapp_connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  label text,                      -- user-defined name, e.g. "Conta principal"
  phone_number text,               -- populated after authentication
  display_name text,               -- WA pushname, populated after auth
  status text not null default 'disconnected'
    check (status in ('disconnected', 'connecting', 'connected')),
  qr_code text,                    -- base64 data URL; cleared once connected
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);

alter table public.whatsapp_connections enable row level security;

create policy "workspace members can manage whatsapp_connections"
  on public.whatsapp_connections for all
  using (is_super_admin() or workspace_id = get_user_workspace_id())
  with check (is_super_admin() or workspace_id = get_user_workspace_id());

-- ─── Report schedules per client ─────────────────────────────────────────────

create table public.whatsapp_report_configs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  connection_id uuid not null references public.whatsapp_connections(id) on delete cascade,
  recipient_phone text not null,           -- E.164, e.g. 5511999998888
  frequency text not null default 'weekly'
    check (frequency in ('daily', 'weekly', 'monthly')),
  send_hour integer not null default 8 check (send_hour between 0 and 23),
  send_day_of_week integer check (send_day_of_week between 0 and 6),   -- 0=Sun
  send_day_of_month integer check (send_day_of_month between 1 and 28),
  enabled boolean not null default true,
  last_sent_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.whatsapp_report_configs enable row level security;

create policy "workspace members can manage whatsapp_report_configs"
  on public.whatsapp_report_configs for all
  using (
    is_super_admin() or
    connection_id in (
      select id from public.whatsapp_connections
      where workspace_id = get_user_workspace_id()
    )
  )
  with check (
    is_super_admin() or
    connection_id in (
      select id from public.whatsapp_connections
      where workspace_id = get_user_workspace_id()
    )
  );

-- ─── Alert send log (rate-limiting) ──────────────────────────────────────────

create table public.whatsapp_alert_logs (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.whatsapp_connections(id) on delete cascade,
  ad_account_id uuid not null references public.ad_accounts(id) on delete cascade,
  alert_type text not null,
  recipient_phone text not null,
  sent_at timestamptz not null default now()
);

alter table public.whatsapp_alert_logs enable row level security;

create policy "workspace members can manage whatsapp_alert_logs"
  on public.whatsapp_alert_logs for all
  using (
    is_super_admin() or
    connection_id in (
      select id from public.whatsapp_connections
      where workspace_id = get_user_workspace_id()
    )
  );

-- Index for rate-limit lookups
create index on public.whatsapp_alert_logs (connection_id, ad_account_id, alert_type, sent_at desc);
