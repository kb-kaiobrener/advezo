-- ============================================================
-- Advezo — Migration 001: Schema inicial (Epic 1)
-- Tabelas: workspaces, workspace_members, invitations
-- RLS: isolamento total por workspace
-- ============================================================

-- Extensões
create extension if not exists "pgcrypto";

-- ──────────────────────────────────────
-- TABELAS
-- ──────────────────────────────────────

create table public.workspaces (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  status      text not null default 'active'
              check (status in ('active', 'archived')),
  owner_id    uuid references auth.users(id) on delete set null,
  logo_url    text,
  created_at  timestamptz not null default now(),
  archived_at timestamptz
);
comment on table public.workspaces is 'Workspaces de agências e diretos do Super Admin';

create table public.workspace_members (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  role         text not null
               check (role in ('super_admin', 'owner', 'client')),
  created_at   timestamptz not null default now(),
  unique (workspace_id, user_id)
);
comment on table public.workspace_members is 'Membros de cada workspace com seus papéis';

create table public.invitations (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email        text not null,
  role         text not null check (role in ('owner', 'client')),
  token        text not null unique
               default encode(gen_random_bytes(32), 'hex'),
  expires_at   timestamptz not null default now() + interval '48 hours',
  accepted_at  timestamptz,
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);
comment on table public.invitations is 'Convites pendentes para owners e clientes';

create table public.clients (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name         text not null,
  email        text not null,
  status       text not null default 'active'
               check (status in ('active', 'archived')),
  auth_user_id uuid references auth.users(id) on delete set null,
  platforms    text[] not null default '{}',
  created_at   timestamptz not null default now(),
  archived_at  timestamptz,
  unique (workspace_id, email)
);
comment on table public.clients is 'Clientes anunciantes dentro de cada workspace';

-- ──────────────────────────────────────
-- ÍNDICES
-- ──────────────────────────────────────

create index idx_workspace_members_user_id
  on public.workspace_members(user_id);

create index idx_workspace_members_workspace_id
  on public.workspace_members(workspace_id);

create index idx_invitations_token
  on public.invitations(token);

create index idx_invitations_email
  on public.invitations(email);

create index idx_clients_workspace_id
  on public.clients(workspace_id);

create index idx_clients_auth_user_id
  on public.clients(auth_user_id);

-- ──────────────────────────────────────
-- FUNÇÕES HELPER (SECURITY DEFINER)
-- Usadas nas políticas RLS para evitar
-- sub-queries repetitivas por transação
-- ──────────────────────────────────────

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members
    where user_id = auth.uid()
      and role = 'super_admin'
  );
$$;

create or replace function public.get_user_workspace_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select workspace_id
  from public.workspace_members
  where user_id = auth.uid()
    and role in ('owner', 'super_admin')
  limit 1;
$$;

create or replace function public.get_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.workspace_members
  where user_id = auth.uid()
  limit 1;
$$;

create or replace function public.get_client_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id
  from public.clients
  where auth_user_id = auth.uid()
  limit 1;
$$;

-- ──────────────────────────────────────
-- ROW LEVEL SECURITY
-- ──────────────────────────────────────

alter table public.workspaces        enable row level security;
alter table public.workspace_members enable row level security;
alter table public.invitations       enable row level security;
alter table public.clients           enable row level security;

-- ── WORKSPACES ──
-- Super Admin: acesso total a todos os workspaces
create policy "workspaces_super_admin_all"
  on public.workspaces for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- Owner: apenas leitura do próprio workspace
create policy "workspaces_owner_select"
  on public.workspaces for select
  using (id = public.get_user_workspace_id());

-- ── WORKSPACE_MEMBERS ──
-- Super Admin: acesso total
create policy "members_super_admin_all"
  on public.workspace_members for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- Owner: leitura dos membros do próprio workspace
create policy "members_owner_select"
  on public.workspace_members for select
  using (workspace_id = public.get_user_workspace_id());

-- Qualquer usuário: lê a própria linha de membro
create policy "members_own_row"
  on public.workspace_members for select
  using (user_id = auth.uid());

-- ── INVITATIONS ──
-- Super Admin: acesso total
create policy "invitations_super_admin_all"
  on public.invitations for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- Owner: CRD nos convites do próprio workspace
create policy "invitations_owner_all"
  on public.invitations for all
  using (workspace_id = public.get_user_workspace_id())
  with check (workspace_id = public.get_user_workspace_id());

-- Qualquer um pode ler um convite pelo token (para aceitar)
create policy "invitations_read_by_token"
  on public.invitations for select
  using (true);

-- ── CLIENTS ──
-- Super Admin: acesso total
create policy "clients_super_admin_all"
  on public.clients for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- Owner: CRD nos clientes do próprio workspace
create policy "clients_owner_all"
  on public.clients for all
  using (workspace_id = public.get_user_workspace_id())
  with check (workspace_id = public.get_user_workspace_id());

-- Client: leitura apenas dos próprios dados
create policy "clients_own_row"
  on public.clients for select
  using (auth_user_id = auth.uid());

-- ──────────────────────────────────────
-- TRIGGER: sincroniza role no app_metadata
-- para que o JWT contenha o role sem DB query extra
-- ──────────────────────────────────────

create or replace function public.sync_member_role_to_metadata()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update auth.users
  set raw_app_meta_data =
    coalesce(raw_app_meta_data, '{}'::jsonb) ||
    jsonb_build_object(
      'role',         new.role,
      'workspace_id', new.workspace_id::text
    )
  where id = new.user_id;
  return new;
end;
$$;

create trigger on_workspace_member_insert_or_update
  after insert or update on public.workspace_members
  for each row execute function public.sync_member_role_to_metadata();
