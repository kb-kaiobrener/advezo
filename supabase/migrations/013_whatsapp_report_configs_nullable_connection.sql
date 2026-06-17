-- Drop the existing CASCADE FK so we can recreate it with SET NULL
alter table public.whatsapp_report_configs
  drop constraint whatsapp_report_configs_connection_id_fkey;

-- Allow connection_id to be NULL (happens when the linked connection is deleted)
alter table public.whatsapp_report_configs
  alter column connection_id drop not null;

-- Recreate FK: deleting a whatsapp_connection now NULLs the field instead of cascading
alter table public.whatsapp_report_configs
  add constraint whatsapp_report_configs_connection_id_fkey
  foreign key (connection_id)
  references public.whatsapp_connections(id)
  on delete set null;

-- Update RLS policy to use client_id for access control.
-- The old policy relied on connection_id which is now nullable, so orphaned configs
-- (connection_id IS NULL) would have been invisible to workspace members.
-- Checking via client_id is equally safe: clients belong to workspaces.
drop policy "workspace members can manage whatsapp_report_configs" on public.whatsapp_report_configs;

create policy "workspace members can manage whatsapp_report_configs"
  on public.whatsapp_report_configs for all
  using (
    is_super_admin() or
    client_id in (
      select id from public.clients
      where workspace_id = get_user_workspace_id()
    )
  )
  with check (
    is_super_admin() or
    client_id in (
      select id from public.clients
      where workspace_id = get_user_workspace_id()
    )
  );
