'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function saveWhatsappReportConfigAction(
  _prev: { error?: string; success?: boolean } | null,
  formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const configId = formData.get('configId') as string | null
  const clientId = formData.get('clientId') as string
  const workspaceId = formData.get('workspaceId') as string
  const connectionId = formData.get('connectionId') as string
  const recipientPhone = (formData.get('recipientPhone') as string)?.replace(/\D/g, '')
  const frequencyRaw = formData.get('frequency') as string
  if (!['daily', 'weekly', 'monthly'].includes(frequencyRaw)) {
    return { error: 'Frequência inválida' }
  }
  const frequency = frequencyRaw as 'daily' | 'weekly' | 'monthly'
  const sendHour = parseInt(formData.get('sendHour') as string, 10)
  const sendDayOfWeek = formData.get('sendDayOfWeek')
  const sendDayOfMonth = formData.get('sendDayOfMonth')

  if (!clientId || !workspaceId || !connectionId || !recipientPhone || !frequency) {
    return { error: 'Preencha todos os campos obrigatórios' }
  }

  if (recipientPhone.length < 10 || recipientPhone.length > 15) {
    return { error: 'Número de telefone inválido (somente dígitos, incluindo DDI e DDD)' }
  }

  if (isNaN(sendHour) || sendHour < 0 || sendHour > 23) {
    return { error: 'Hora de envio inválida' }
  }

  const admin = createAdminClient()
  const sharedFields = {
    connection_id: connectionId,
    recipient_phone: recipientPhone,
    frequency,
    send_hour: sendHour,
    send_day_of_week: sendDayOfWeek ? parseInt(sendDayOfWeek as string, 10) : null,
    send_day_of_month: sendDayOfMonth ? parseInt(sendDayOfMonth as string, 10) : null,
    enabled: true,
  }

  if (configId) {
    const { error } = await admin
      .from('whatsapp_report_configs')
      .update(sharedFields)
      .eq('id', configId)
    if (error) return { error: error.message }
  } else {
    const { error } = await admin
      .from('whatsapp_report_configs')
      .insert({ client_id: clientId, ...sharedFields })
    if (error) return { error: error.message }
  }

  revalidatePath(`/workspace/${workspaceId}/clients/${clientId}`)
  return { success: true }
}

export async function deleteWhatsappReportConfigAction(
  configId: string,
  workspaceId: string,
  clientId: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { error } = await admin
    .from('whatsapp_report_configs')
    .delete()
    .eq('id', configId)

  if (error) return { error: error.message }

  revalidatePath(`/workspace/${workspaceId}/clients/${clientId}`)
  return {}
}

export async function toggleWhatsappReportConfigAction(
  configId: string,
  enabled: boolean,
  workspaceId: string,
  clientId: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  await admin.from('whatsapp_report_configs').update({ enabled }).eq('id', configId)

  revalidatePath(`/workspace/${workspaceId}/clients/${clientId}`)
  return {}
}
