'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'

export async function saveClientContextAction(
  _prev: { error?: string; success?: boolean } | null,
  formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const clientId = formData.get('clientId') as string
  const workspaceId = formData.get('workspaceId') as string
  const isUpdate = formData.get('isUpdate') === 'true'

  if (!clientId || !workspaceId) return { error: 'Parâmetros inválidos' }

  const fields = {
    niche: (formData.get('niche') as string)?.trim() || null,
    product: (formData.get('product') as string)?.trim() || null,
    target_audience: (formData.get('targetAudience') as string)?.trim() || null,
    tone_of_voice: (formData.get('toneOfVoice') as string)?.trim() || null,
    differentials: (formData.get('differentials') as string)?.trim() || null,
    updated_at: new Date().toISOString(),
  }

  const admin = createAdminClient()

  if (isUpdate) {
    const { error } = await admin
      .from('client_contexts')
      .update(fields)
      .eq('client_id', clientId)
    if (error) return { error: error.message }
  } else {
    const { error } = await admin
      .from('client_contexts')
      .insert({ client_id: clientId, workspace_id: workspaceId, ...fields })
    if (error) return { error: error.message }
  }

  revalidatePath(`/workspace/${workspaceId}/clients/${clientId}`)
  return { success: true }
}
