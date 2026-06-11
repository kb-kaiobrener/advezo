'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function saveAccountViewAction(
  _prev: unknown,
  formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const viewId = formData.get('viewId') as string | null
  const workspaceId = formData.get('workspaceId') as string
  const name = (formData.get('name') as string | null)?.trim()
  const accountIdsJson = formData.get('accountIds') as string
  const columnsJson = formData.get('columns') as string

  if (!name) return { error: 'Nome é obrigatório' }
  if (!workspaceId) return { error: 'Workspace inválido' }

  let accountIds: string[]
  let columns: string[]

  try {
    accountIds = JSON.parse(accountIdsJson)
    columns = JSON.parse(columnsJson)
  } catch {
    return { error: 'Dados inválidos' }
  }

  if (!Array.isArray(accountIds) || accountIds.length === 0) {
    return { error: 'Selecione ao menos uma conta' }
  }
  if (!Array.isArray(columns) || columns.length === 0) {
    return { error: 'Selecione ao menos uma coluna' }
  }

  const now = new Date().toISOString()

  if (viewId) {
    const { error } = await supabase
      .from('account_views')
      .update({ name, account_ids: accountIds, columns, updated_at: now })
      .eq('id', viewId)
      .eq('workspace_id', workspaceId)
    if (error) return { error: error.message }
  } else {
    const { error } = await supabase
      .from('account_views')
      .insert({
        workspace_id: workspaceId,
        name,
        account_ids: accountIds,
        columns,
        created_by: user.id,
        updated_at: now,
      })
    if (error) return { error: error.message }
  }

  revalidatePath(`/workspace/${workspaceId}/monitor`)
  return { success: true }
}

export async function deleteAccountViewAction(
  viewId: string,
  workspaceId: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('account_views')
    .delete()
    .eq('id', viewId)
    .eq('workspace_id', workspaceId)

  if (error) return { error: error.message }

  revalidatePath(`/workspace/${workspaceId}/monitor`)
  return {}
}
