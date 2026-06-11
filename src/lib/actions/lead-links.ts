'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { encryptToken, decryptToken } from '@/lib/ads/crypto'
import { revalidatePath } from 'next/cache'

// ─── Pixel config ─────────────────────────────────────────────────────────────

export async function savePixelConfigAction(
  _prev: { error?: string; success?: boolean } | null,
  formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const clientId = formData.get('clientId') as string
  const workspaceId = formData.get('workspaceId') as string
  const pixelId = (formData.get('pixelId') as string)?.trim()
  const accessToken = (formData.get('accessToken') as string)?.trim()
  const testEventCode = (formData.get('testEventCode') as string)?.trim() || null
  const isUpdate = formData.get('isUpdate') === 'true'

  if (!pixelId || !workspaceId || !clientId) {
    return { error: 'Pixel ID e workspace são obrigatórios' }
  }

  // Only encrypt if a new token was provided (non-empty)
  const admin = createAdminClient()

  if (isUpdate && !accessToken) {
    // Update metadata only (keep existing token)
    const { error } = await admin
      .from('pixel_configs')
      .update({ pixel_id: pixelId, test_event_code: testEventCode })
      .eq('client_id', clientId)
    if (error) return { error: error.message }
  } else {
    if (!accessToken) return { error: 'Token de acesso é obrigatório' }
    const tokenEnc = encryptToken(accessToken)

    if (isUpdate) {
      const { error } = await admin
        .from('pixel_configs')
        .update({ pixel_id: pixelId, access_token_enc: tokenEnc, test_event_code: testEventCode })
        .eq('client_id', clientId)
      if (error) return { error: error.message }
    } else {
      const { error } = await admin
        .from('pixel_configs')
        .insert({ workspace_id: workspaceId, client_id: clientId, pixel_id: pixelId, access_token_enc: tokenEnc, test_event_code: testEventCode })
      if (error) return { error: error.message }
    }
  }

  revalidatePath(`/workspace/${workspaceId}/clients/${clientId}`)
  return { success: true }
}

export async function deletePixelConfigAction(
  configId: string,
  workspaceId: string,
  clientId: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { error } = await admin.from('pixel_configs').delete().eq('id', configId)
  if (error) return { error: error.message }

  revalidatePath(`/workspace/${workspaceId}/clients/${clientId}`)
  return {}
}

// ─── Lead tracking links ─────────────────────────────────────────────────────

export async function createLeadLinkAction(
  _prev: { error?: string; success?: boolean; link?: { id: string; short_code: string } } | null,
  formData: FormData,
): Promise<{ error?: string; success?: boolean; link?: { id: string; short_code: string } }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const clientId = formData.get('clientId') as string
  const workspaceId = formData.get('workspaceId') as string
  const whatsappPhone = (formData.get('whatsappPhone') as string)?.replace(/\D/g, '')
  const whatsappMessage = (formData.get('whatsappMessage') as string)?.trim() || null
  const label = (formData.get('label') as string)?.trim() || null
  const utmSource = (formData.get('utmSource') as string)?.trim() || 'meta'
  const utmMedium = (formData.get('utmMedium') as string)?.trim() || 'cpc'
  const utmCampaign = (formData.get('utmCampaign') as string)?.trim() || null
  const utmContent = (formData.get('utmContent') as string)?.trim() || null
  const adAccountId = (formData.get('adAccountId') as string) || null

  if (!clientId || !workspaceId || !whatsappPhone) {
    return { error: 'Número do WhatsApp é obrigatório' }
  }
  if (whatsappPhone.length < 10 || whatsappPhone.length > 15) {
    return { error: 'Número inválido (inclua DDI e DDD, somente dígitos)' }
  }

  const admin = createAdminClient()
  const { data, error } = await admin
    .from('lead_tracking_links')
    .insert({
      workspace_id: workspaceId,
      client_id: clientId,
      ad_account_id: adAccountId,
      label,
      whatsapp_phone: whatsappPhone,
      whatsapp_message: whatsappMessage,
      utm_source: utmSource,
      utm_medium: utmMedium,
      utm_campaign: utmCampaign,
      utm_content: utmContent,
      created_by: user.id,
    })
    .select('id, short_code')
    .single()

  if (error) return { error: error.message }

  revalidatePath(`/workspace/${workspaceId}/clients/${clientId}`)
  return { success: true, link: data }
}

export async function deleteLeadLinkAction(
  linkId: string,
  workspaceId: string,
  clientId: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { error } = await admin.from('lead_tracking_links').delete().eq('id', linkId)
  if (error) return { error: error.message }

  revalidatePath(`/workspace/${workspaceId}/clients/${clientId}`)
  return {}
}

// ─── Decrypt pixel token (server-only, for Conversions API calls) ─────────────

export async function getDecryptedPixelToken(clientId: string): Promise<{ pixelId: string; accessToken: string; testEventCode: string | null } | null> {
  const admin = createAdminClient()
  const { data } = await admin
    .from('pixel_configs')
    .select('pixel_id, access_token_enc, test_event_code, enabled')
    .eq('client_id', clientId)
    .eq('enabled', true)
    .single()

  if (!data) return null

  try {
    const accessToken = decryptToken(data.access_token_enc)
    return { pixelId: data.pixel_id, accessToken, testEventCode: data.test_event_code }
  } catch {
    return null
  }
}
