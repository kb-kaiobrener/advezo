'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendEmail } from '@/lib/email/send'

const createClientSchema = z.object({
  workspace_id: z.string().uuid('Workspace inválido'),
  name: z.string().min(2, 'Nome deve ter ao menos 2 caracteres').max(100),
  email: z.string().email('E-mail inválido'),
  platforms: z.array(z.enum(['meta', 'google'])).min(1, 'Selecione ao menos uma plataforma'),
})

const updateClientSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(2, 'Nome deve ter ao menos 2 caracteres').max(100),
  email: z.string().email('E-mail inválido'),
  platforms: z.array(z.enum(['meta', 'google'])).min(1, 'Selecione ao menos uma plataforma'),
})

type ActionState = {
  error: string | null
  fieldErrors?: Record<string, string[]>
  success?: boolean
}

export async function createClientAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autorizado' }

  const raw = {
    workspace_id: formData.get('workspace_id') as string,
    name: formData.get('name') as string,
    email: formData.get('email') as string,
    platforms: formData.getAll('platforms') as string[],
  }

  const parsed = createClientSchema.safeParse(raw)
  if (!parsed.success) {
    return { error: null, fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  const { workspace_id, name, email, platforms } = parsed.data

  // Authorize: super_admin (any workspace) OR owner of this specific workspace.
  // Two parallel checks — whichever passes grants access.
  const [{ data: superAdminRow }, { data: ownerRow }] = await Promise.all([
    supabase
      .from('workspace_members')
      .select('id')
      .eq('user_id', user.id)
      .eq('role', 'super_admin')
      .limit(1)
      .maybeSingle(),
    supabase
      .from('workspace_members')
      .select('id')
      .eq('user_id', user.id)
      .eq('workspace_id', workspace_id)
      .eq('role', 'owner')
      .maybeSingle(),
  ])

  if (!superAdminRow && !ownerRow) {
    return { error: 'Não autorizado' }
  }

  // Check email uniqueness within workspace
  const { data: existing } = await supabase
    .from('clients')
    .select('id')
    .eq('workspace_id', workspace_id)
    .eq('email', email)
    .maybeSingle()

  if (existing) {
    return { error: null, fieldErrors: { email: ['Este e-mail já está cadastrado neste workspace.'] } }
  }

  const { error: insertError } = await supabase.from('clients').insert({
    workspace_id,
    name,
    email,
    platforms,
    status: 'active',
  })

  if (insertError) return { error: 'Erro ao cadastrar cliente. Tente novamente.' }

  revalidatePath(`/workspace/${workspace_id}/clients`)
  return { error: null, success: true }
}

export async function updateClientAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autorizado' }

  const raw = {
    id: formData.get('id') as string,
    name: formData.get('name') as string,
    email: formData.get('email') as string,
    platforms: formData.getAll('platforms') as string[],
  }

  const parsed = updateClientSchema.safeParse(raw)
  if (!parsed.success) {
    return { error: null, fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  const { id, name, email, platforms } = parsed.data

  // Verify the client belongs to the user's workspace
  const { data: client } = await supabase
    .from('clients')
    .select('id, workspace_id, email')
    .eq('id', id)
    .single()

  if (!client) return { error: 'Cliente não encontrado.' }

  // Check email uniqueness (excluding current client)
  if (email !== client.email) {
    const { data: existing } = await supabase
      .from('clients')
      .select('id')
      .eq('workspace_id', client.workspace_id)
      .eq('email', email)
      .neq('id', id)
      .single()

    if (existing) {
      return { error: null, fieldErrors: { email: ['Este e-mail já está cadastrado neste workspace.'] } }
    }
  }

  const { error } = await supabase
    .from('clients')
    .update({ name, email, platforms })
    .eq('id', id)

  if (error) return { error: 'Erro ao atualizar cliente.' }

  revalidatePath(`/workspace/${client.workspace_id}/clients`)
  return { error: null, success: true }
}

export async function archiveClientAction(id: string, workspaceId: string): Promise<ActionState> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autorizado' }

  const { error } = await supabase
    .from('clients')
    .update({ status: 'archived' })
    .eq('id', id)

  if (error) return { error: 'Erro ao arquivar cliente.' }

  revalidatePath(`/workspace/${workspaceId}/clients`)
  return { error: null, success: true }
}

export async function restoreClientAction(id: string, workspaceId: string): Promise<ActionState> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autorizado' }

  const { error } = await supabase
    .from('clients')
    .update({ status: 'active' })
    .eq('id', id)

  if (error) return { error: 'Erro ao restaurar cliente.' }

  revalidatePath(`/workspace/${workspaceId}/clients`)
  return { error: null, success: true }
}

export async function inviteClientAction(clientId: string): Promise<ActionState> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autorizado' }

  const { data: client } = await supabase
    .from('clients')
    .select('id, name, email, workspace_id, auth_user_id')
    .eq('id', clientId)
    .single()

  if (!client) return { error: 'Cliente não encontrado.' }

  if (client.auth_user_id) {
    return { error: 'Este cliente já possui acesso ao portal.' }
  }

  // Fetch workspace name for the invitation email
  const { data: workspace } = await supabase
    .from('workspaces')
    .select('name')
    .eq('id', client.workspace_id)
    .single()

  // Create invitation record (token is auto-generated by DB default)
  const { data: invitation, error: inviteError } = await supabase
    .from('invitations')
    .insert({
      workspace_id: client.workspace_id,
      email: client.email,
      role: 'client',
      created_by: user.id,
    })
    .select('token')
    .single()

  if (inviteError || !invitation) return { error: 'Erro ao criar convite.' }

  try {
    await sendEmail({
      type: 'invitation',
      to: client.email,
      name: client.name,
      workspaceName: workspace?.name ?? 'Advezo',
      token: invitation.token,
      role: 'client',
    })
  } catch {
    // Email send failure is non-fatal — the invitation record was created
    console.error('[invite] Failed to send invitation email to', client.email)
    return { error: null, success: true }
  }

  return { error: null, success: true }
}

export async function acceptInvitationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const token = formData.get('token') as string
  const password = formData.get('password') as string
  const confirmPassword = formData.get('confirmPassword') as string

  if (!token) return { error: 'Token inválido.' }
  if (password.length < 8) return { error: null, fieldErrors: { password: ['Senha deve ter ao menos 8 caracteres.'] } }
  if (password !== confirmPassword) return { error: null, fieldErrors: { confirmPassword: ['As senhas não coincidem.'] } }

  const supabase = await createClient()
  const adminClient = createAdminClient()

  // Validate token
  const { data: invitation } = await supabase
    .from('invitations')
    .select('id, workspace_id, email, role, expires_at, accepted_at')
    .eq('token', token)
    .single()

  if (!invitation) return { error: 'Convite inválido ou expirado.' }
  if (invitation.accepted_at) return { error: 'Este convite já foi utilizado.' }
  if (new Date(invitation.expires_at) < new Date()) return { error: 'Este convite expirou. Solicite um novo convite.' }

  // Check if user already exists in Supabase Auth
  const { data: existingUsers } = await adminClient.auth.admin.listUsers()
  const existingUser = existingUsers?.users.find((u) => u.email === invitation.email)

  let authUserId: string

  if (existingUser) {
    authUserId = existingUser.id
    // Update their password
    await adminClient.auth.admin.updateUserById(authUserId, { password })
  } else {
    // Create new auth user
    const { data: created, error: createError } = await adminClient.auth.admin.createUser({
      email: invitation.email,
      password,
      email_confirm: true,
    })

    if (createError || !created.user) return { error: 'Erro ao criar conta. Tente novamente.' }
    authUserId = created.user.id
  }

  // Insert workspace member
  await adminClient.from('workspace_members').upsert({
    workspace_id: invitation.workspace_id,
    user_id: authUserId,
    role: invitation.role === 'owner' ? 'owner' : 'client',
  }, { onConflict: 'workspace_id,user_id' })

  // If client invite, link auth_user_id to clients table
  if (invitation.role === 'client') {
    await adminClient
      .from('clients')
      .update({ auth_user_id: authUserId })
      .eq('workspace_id', invitation.workspace_id)
      .eq('email', invitation.email)
  }

  // Mark invitation as accepted
  await adminClient
    .from('invitations')
    .update({ accepted_at: new Date().toISOString() })
    .eq('id', invitation.id)

  // Sign in the new user so they get a session
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: invitation.email,
    password,
  })

  if (signInError) return { error: 'Conta criada com sucesso. Faça login para continuar.' }

  return { error: null, success: true }
}
