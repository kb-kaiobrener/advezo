-- ============================================================
-- Advezo — Seed: Super Admin inicial
-- ============================================================
-- Passo 1: Crie um usuário normalmente pelo Supabase Auth
--          (painel ou sign up na UI)
-- Passo 2: Execute o bloco abaixo substituindo o email

do $$
declare
  v_user_id   uuid;
  v_workspace_id uuid;
begin
  -- Busca o usuário pelo email (troque pelo email do gestor)
  select id into v_user_id
  from auth.users
  where email = 'seu-email@exemplo.com'
  limit 1;

  if v_user_id is null then
    raise exception 'Usuário não encontrado. Registre-se primeiro.';
  end if;

  -- Cria o workspace pessoal (clientes diretos)
  insert into public.workspaces (name, owner_id)
  values ('Workspace Próprio', v_user_id)
  returning id into v_workspace_id;

  -- Adiciona como Super Admin
  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_workspace_id, v_user_id, 'super_admin');

  raise notice 'Super Admin configurado: % (workspace: %)', v_user_id, v_workspace_id;
end;
$$;
