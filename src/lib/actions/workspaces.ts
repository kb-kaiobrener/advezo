'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const createWorkspaceSchema = z.object({
  name: z.string().min(2, 'Nome deve ter ao menos 2 caracteres').max(80, 'Nome muito longo'),
  ownerEmail: z.string().email('E-mail inválido'),
})

const updateWorkspaceSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(2, 'Nome deve ter ao menos 2 caracteres').max(80, 'Nome muito longo'),
})

type ActionState = {
  error: string | null
  fieldErrors?: Record<string, string[]>
  success?: boolean
}

export async function createWorkspaceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autorizado' }

  const raw = {
    name: formData.get('name') as string,
    ownerEmail: formData.get('ownerEmail') as string,
  }

  const parsed = createWorkspaceSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      error: null,
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    }
  }

  const { name, ownerEmail } = parsed.data

  // Create workspace — owner will be assigned after invitation accepted (E2)
  const { data: workspace, error: createError } = await supabase
    .from('workspaces')
    .insert({ name, owner_id: user.id, status: 'active' })
    .select('id')
    .single()

  if (createError || !workspace) {
    return { error: 'Erro ao criar workspace. Tente novamente.' }
  }

  // Add creator as super_admin member
  await supabase.from('workspace_members').insert({
    workspace_id: workspace.id,
    user_id: user.id,
    role: 'super_admin',
  })

  // Queue an invitation for the owner email (full invitation flow implemented in E2)
  await supabase.from('invitations').insert({
    workspace_id: workspace.id,
    email: ownerEmail,
    role: 'owner',
    created_by: user.id,
  })

  revalidatePath('/dashboard')
  revalidatePath('/dashboard/workspaces')

  return { error: null, success: true }
}

export async function archiveWorkspaceAction(id: string): Promise<ActionState> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autorizado' }

  const { error } = await supabase
    .from('workspaces')
    .update({ status: 'archived' })
    .eq('id', id)

  if (error) return { error: 'Erro ao arquivar workspace.' }

  revalidatePath('/dashboard')
  revalidatePath('/dashboard/workspaces')
  return { error: null, success: true }
}

export async function restoreWorkspaceAction(id: string): Promise<ActionState> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autorizado' }

  const { error } = await supabase
    .from('workspaces')
    .update({ status: 'active' })
    .eq('id', id)

  if (error) return { error: 'Erro ao restaurar workspace.' }

  revalidatePath('/dashboard')
  revalidatePath('/dashboard/workspaces')
  return { error: null, success: true }
}

export async function updateWorkspaceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autorizado' }

  const raw = {
    id: formData.get('id') as string,
    name: formData.get('name') as string,
  }

  const parsed = updateWorkspaceSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      error: null,
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    }
  }

  const { id, name } = parsed.data

  const { error } = await supabase
    .from('workspaces')
    .update({ name })
    .eq('id', id)

  if (error) return { error: 'Erro ao atualizar workspace.' }

  revalidatePath('/dashboard')
  revalidatePath('/dashboard/workspaces')
  return { error: null, success: true }
}
