'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import { decryptToken, encryptToken } from '@/lib/ads/crypto'
import { googleRefreshAccessToken } from '@/lib/ads/google'
import { metaPublishCampaign, type MetaPublishInput } from '@/lib/ads/meta-create'
import { googlePublishCampaign, type GooglePublishInput } from '@/lib/ads/google-create'
import type { WizardConfig } from '@/app/(workspace)/workspace/[id]/campaigns/new/wizard'

const BUCKET = 'campaign-creatives'

// ─── Save draft ───────────────────────────────────────────────────────────────

export async function saveCampaignDraftAction(
  config: WizardConfig,
  workspaceId: string,
): Promise<{ submissionId?: string; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { data, error } = await supabase
    .from('campaign_submissions')
    .insert({
      workspace_id: workspaceId,
      client_id: config.clientId,
      ad_account_id: config.adAccountId,
      platform: config.platform as 'meta' | 'google',
      config: config as unknown as import('@/lib/supabase/types').Json,
      status: 'draft',
      created_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .select('id')
    .single()

  if (error || !data) return { error: error?.message ?? 'Erro ao salvar rascunho' }

  // Save creative records
  if (config.creatives.length > 0) {
    await supabase.from('campaign_creatives').insert(
      config.creatives.map(c => ({
        submission_id: data.id,
        workspace_id: workspaceId,
        storage_path: c.storagePath,
        file_name: c.fileName,
        file_type: c.fileType as 'image' | 'video',
        mime_type: c.mimeType,
        file_size_bytes: c.fileSizeBytes,
      })),
    )
  }

  revalidatePath(`/workspace/${workspaceId}/campaigns`)
  return { submissionId: data.id }
}

// ─── Publish ──────────────────────────────────────────────────────────────────

export async function publishCampaignAction(
  submissionId: string,
  workspaceId: string,
): Promise<{ error?: string; externalCampaignId?: string }> {
  const supabase = await createClient()
  const admin = createAdminClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  // Mark as pending
  await supabase
    .from('campaign_submissions')
    .update({ status: 'pending', updated_at: new Date().toISOString() })
    .eq('id', submissionId)
    .eq('workspace_id', workspaceId)

  try {
    // Load submission + creatives
    const { data: submission } = await admin
      .from('campaign_submissions')
      .select('*, campaign_creatives(*)')
      .eq('id', submissionId)
      .single()

    if (!submission) throw new Error('Submissão não encontrada')

    const config = submission.config as unknown as WizardConfig

    // Load ad account + decrypt token
    const { data: account } = await admin
      .from('ad_accounts')
      .select('*')
      .eq('id', submission.ad_account_id)
      .single()

    if (!account?.access_token_enc) throw new Error('Conta sem token de acesso')

    let accessToken = decryptToken(account.access_token_enc)

    // Google: refresh token if needed
    if (submission.platform === 'google') {
      if (!account.refresh_token_enc) throw new Error('Conta Google sem refresh token')
      const needsRefresh = !account.token_expires_at ||
        new Date(account.token_expires_at) < new Date(Date.now() + 5 * 60 * 1000)
      if (needsRefresh) {
        const refreshToken = decryptToken(account.refresh_token_enc)
        const newTokens = await googleRefreshAccessToken(refreshToken)
        accessToken = newTokens.accessToken
        await admin.from('ad_accounts').update({
          access_token_enc: encryptToken(accessToken),
          token_expires_at: newTokens.expiresAt?.toISOString() ?? null,
        }).eq('id', account.id)
      }
    }

    // Download first creative if exists
    type CreativeRow = { storage_path: string; file_name: string; mime_type: string; file_type: string }
    const creatives = (submission as Record<string, unknown>).campaign_creatives as CreativeRow[] | undefined ?? []
    let imageBytes: Buffer | undefined
    let imageFileName: string | undefined
    let imageMimeType: string | undefined

    const firstImage = creatives.find(c => c.file_type === 'image')
    if (firstImage) {
      const { data: fileData, error: dlErr } = await admin.storage
        .from(BUCKET)
        .download(firstImage.storage_path)
      if (!dlErr && fileData) {
        imageBytes = Buffer.from(await fileData.arrayBuffer())
        imageFileName = firstImage.file_name
        imageMimeType = firstImage.mime_type
      }
    }

    // ── Publish ────────────────────────────────────────────────────────────────
    let externalCampaignId: string

    if (submission.platform === 'meta') {
      const budgetCents = Math.round(parseFloat(config.budgetAmount) * 100)
      const isDaily = config.budgetType === 'daily'

      const input: MetaPublishInput = {
        accountId: account.external_account_id,
        status: 'PAUSED',
        campaign: {
          name: config.campaignName,
          objective: config.metaObjective ?? 'OUTCOME_TRAFFIC',
          status: 'PAUSED',
          dailyBudgetCents: isDaily ? budgetCents : undefined,
          lifetimeBudgetCents: !isDaily ? budgetCents : undefined,
        },
        adSet: {
          name: `${config.campaignName} — Conjunto`,
          optimizationGoal: config.metaOptimizationGoal ?? 'LINK_CLICKS',
          billingEvent: 'IMPRESSIONS',
          dailyBudgetCents: isDaily ? budgetCents : undefined,
          lifetimeBudgetCents: !isDaily ? budgetCents : undefined,
          startTime: config.startDate ? new Date(config.startDate).toISOString() : undefined,
          endTime: config.endDate ? new Date(config.endDate).toISOString() : undefined,
          targeting: {
            ageMin: config.ageMin ? parseInt(config.ageMin) : undefined,
            ageMax: config.ageMax ? parseInt(config.ageMax) : undefined,
            genderIds: config.gender === 'MALE' ? [1] : config.gender === 'FEMALE' ? [2] : undefined,
            geoLocations: { countries: config.countries.length > 0 ? config.countries : ['BR'] },
          },
          status: 'PAUSED',
        },
        creative: {
          name: `${config.campaignName} — Criativo`,
          pageId: config.metaPageId ?? '',
          message: config.adBody,
          headline: config.adHeadlines[0] ?? config.campaignName,
          description: config.adDescriptions[0],
          linkUrl: config.destinationUrl,
          callToActionType: 'LEARN_MORE',
        },
        adName: `${config.campaignName} — Anúncio`,
        imageBytes,
        imageFileName,
        imageMimeType,
      }

      const result = await metaPublishCampaign(accessToken, input)
      externalCampaignId = result.campaignId

    } else {
      // Google
      const budgetMicros = Math.round(parseFloat(config.budgetAmount) * 1_000_000)
      const keywords = config.keywords
        .split('\n')
        .map(k => k.trim())
        .filter(Boolean)
        .map(k => ({ text: k, matchType: config.keywordMatchType as 'BROAD' | 'PHRASE' | 'EXACT' }))

      const startDateGoogle = config.startDate ? config.startDate.replace(/-/g, '') : undefined
      const endDateGoogle = config.endDate ? config.endDate.replace(/-/g, '') : undefined

      const input: GooglePublishInput = {
        customerId: account.external_account_id,
        budget: { name: `${config.campaignName} — Budget`, amountMicros: budgetMicros },
        campaign: {
          name: config.campaignName,
          advertisingChannelType: (config.googleChannelType ?? 'SEARCH') as 'SEARCH' | 'DISPLAY' | 'VIDEO' | 'SHOPPING' | 'SMART',
          status: 'PAUSED',
          startDate: startDateGoogle,
          endDate: endDateGoogle,
        },
        adGroup: {
          name: `${config.campaignName} — Grupo`,
          status: 'PAUSED',
          cpcBidMicros: 1_000_000, // default R$1.00 CPC
        },
        keywords,
        rsa: {
          finalUrls: [config.destinationUrl],
          headlines: config.adHeadlines.slice(0, 15),
          descriptions: config.adDescriptions.slice(0, 4),
          status: 'PAUSED',
        },
      }

      const result = await googlePublishCampaign(accessToken, input)
      externalCampaignId = result.campaignId
    }

    // Update submission as published
    await admin.from('campaign_submissions').update({
      status: 'published',
      external_campaign_id: externalCampaignId,
      published_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq('id', submissionId)

    revalidatePath(`/workspace/${workspaceId}/campaigns`)
    return { externalCampaignId }

  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await admin.from('campaign_submissions').update({
      status: 'error',
      publish_error: message.slice(0, 1000),
      updated_at: new Date().toISOString(),
    }).eq('id', submissionId)
    return { error: message }
  }
}

// ─── Delete draft ─────────────────────────────────────────────────────────────

export async function deleteCampaignSubmissionAction(
  submissionId: string,
  workspaceId: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('campaign_submissions')
    .delete()
    .eq('id', submissionId)
    .eq('workspace_id', workspaceId)
    .in('status', ['draft', 'error'])

  if (error) return { error: error.message }

  revalidatePath(`/workspace/${workspaceId}/campaigns`)
  return {}
}
