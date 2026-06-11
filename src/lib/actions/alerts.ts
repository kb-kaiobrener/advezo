'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

export async function acknowledgeAlertAction(alertId: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('alert_events')
    .update({ acknowledged_at: new Date().toISOString(), acknowledged_by: user.id })
    .eq('id', alertId)
    .is('acknowledged_at', null)

  if (error) return { error: error.message }
  revalidatePath('/workspace/[id]/monitor', 'page')
  return {}
}

export async function acknowledgeAllAlertsAction(workspaceId: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('alert_events')
    .update({ acknowledged_at: new Date().toISOString(), acknowledged_by: user.id })
    .eq('workspace_id', workspaceId)
    .is('acknowledged_at', null)

  if (error) return { error: error.message }
  revalidatePath('/workspace/[id]/monitor', 'page')
  return {}
}

const alertConfigSchema = z.object({
  adAccountId: z.string().uuid(),
  workspaceId: z.string().uuid(),
  spendPctThresholds: z.array(z.number().int().min(1).max(100)).min(0).max(6),
  inactiveDaysThreshold: z.number().int().min(1).max(90),
  enabled: z.boolean(),
})

export async function saveAlertConfigAction(
  _prev: unknown,
  formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const raw = {
    adAccountId: formData.get('adAccountId') as string,
    workspaceId: formData.get('workspaceId') as string,
    spendPctThresholds: formData.getAll('thresholds').map(Number),
    inactiveDaysThreshold: Number(formData.get('inactiveDays') ?? 7),
    enabled: formData.get('enabled') === 'true',
  }

  const parsed = alertConfigSchema.safeParse(raw)
  if (!parsed.success) return { error: 'Dados inválidos' }

  const { adAccountId, workspaceId, spendPctThresholds, inactiveDaysThreshold, enabled } = parsed.data

  // Verify ownership
  const { data: account } = await supabase
    .from('ad_accounts')
    .select('id')
    .eq('id', adAccountId)
    .eq('workspace_id', workspaceId)
    .single()

  if (!account) return { error: 'Conta não encontrada' }

  const { error } = await supabase
    .from('alert_configs')
    .upsert({
      ad_account_id: adAccountId,
      workspace_id: workspaceId,
      spend_pct_thresholds: spendPctThresholds,
      inactive_days_threshold: inactiveDaysThreshold,
      enabled,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'ad_account_id' })

  if (error) return { error: error.message }
  revalidatePath(`/workspace/${workspaceId}/monitor`)
  return { success: true }
}
