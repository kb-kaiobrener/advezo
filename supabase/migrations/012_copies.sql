-- ─── Business context per client (used to personalise copy generation) ──────

create table public.client_contexts (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null unique references public.clients(id) on delete cascade,
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  niche         text,              -- ex: "ecommerce de moda feminina"
  product       text,              -- ex: "roupas de festa online"
  target_audience text,            -- ex: "mulheres 25-45, classe B/C"
  tone_of_voice text,              -- ex: "descontraído, próximo, empolgante"
  differentials text,              -- ex: "frete grátis, entrega em 24h, tamanhos P-EG"
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.client_contexts enable row level security;

create policy "workspace members manage client_contexts"
  on public.client_contexts for all
  using (is_super_admin() or workspace_id = get_user_workspace_id())
  with check (is_super_admin() or workspace_id = get_user_workspace_id());

-- ─── Copy generation history ──────────────────────────────────────────────────

create table public.copy_generations (
  id             uuid primary key default gen_random_uuid(),
  client_id      uuid not null references public.clients(id) on delete cascade,
  workspace_id   uuid not null references public.workspaces(id) on delete cascade,
  creative_type  text not null check (creative_type in ('video', 'static')),
  objective      text not null check (objective in ('conversion', 'leads', 'traffic', 'engagement')),
  variations     jsonb not null default '[]',  -- array of 3 variation objects
  model          text not null,
  input_tokens   integer,
  output_tokens  integer,
  created_by     uuid references auth.users(id),
  created_at     timestamptz not null default now()
);

alter table public.copy_generations enable row level security;

create policy "workspace members manage copy_generations"
  on public.copy_generations for all
  using (is_super_admin() or workspace_id = get_user_workspace_id())
  with check (is_super_admin() or workspace_id = get_user_workspace_id());

create index on public.copy_generations (client_id, created_at desc);
