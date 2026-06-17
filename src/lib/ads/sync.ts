import { createAdminClient } from '@/lib/supabase/admin'
import { decryptToken, encryptToken } from './crypto'
import {
  metaGetAdAccounts,
  metaGetCampaigns,
  metaGetCampaignStats,
  metaExtendToken,
  metaGetCurrentMonthSpend,
} from './meta'
import {
  googleRefreshAccessToken,
  googleGetCampaigns,
  googleGetAdGroups,
  googleGetCampaignStats,
  googleGetCurrentMonthSpend,
} from './google'
import { classifyError } from './types'

const DAYS_BEFORE_META_TOKEN_EXTEND = 7

interface SyncAccountResult {
  adAccountId: string
  success: boolean
  campaignsSynced: number
  error?: string
}

export async function syncAccount(adAccountId: string): Promise<SyncAccountResult> {
  const admin = createAdminClient()

  const { data: account } = await admin
    .from('ad_accounts')
    .select('*')
    .eq('id', adAccountId)
    .single()

  if (!account || !account.access_token_enc) {
    return { adAccountId, success: false, campaignsSynced: 0, error: 'No token available' }
  }

  try {
    let accessToken = decryptToken(account.access_token_enc)

    // ── Token refresh/extension ──────────────────────────────────────────────
    if (account.platform === 'google') {
      if (!account.refresh_token_enc) {
        await markAccountError(admin, account, { type: 'token_expired', message: 'Missing refresh token' })
        return { adAccountId, success: false, campaignsSynced: 0, error: 'Missing refresh token' }
      }
      const needsRefresh = !account.token_expires_at ||
        new Date(account.token_expires_at) < new Date(Date.now() + 5 * 60 * 1000)

      if (needsRefresh) {
        const refreshToken = decryptToken(account.refresh_token_enc)
        const newTokens = await googleRefreshAccessToken(refreshToken)
        accessToken = newTokens.accessToken
        await admin.from('ad_accounts').update({
          access_token_enc: encryptToken(accessToken),
          token_expires_at: newTokens.expiresAt?.toISOString() ?? null,
          status: 'active',
        }).eq('id', adAccountId)
      }
    } else if (account.platform === 'meta') {
      // Extend Meta long-lived token if expiring in < 7 days
      if (account.token_expires_at) {
        const daysUntilExpiry = (new Date(account.token_expires_at).getTime() - Date.now()) / 86400000
        if (daysUntilExpiry < DAYS_BEFORE_META_TOKEN_EXTEND) {
          try {
            const extended = await metaExtendToken(accessToken)
            accessToken = extended.accessToken
            await admin.from('ad_accounts').update({
              access_token_enc: encryptToken(accessToken),
              token_expires_at: extended.expiresAt?.toISOString() ?? null,
            }).eq('id', adAccountId)
          } catch {
            // Non-fatal — continue with current token
          }
        }
      }
    }

    // ── Fetch campaigns + stats ────────────────────────────────────────────────
    let campaigns
    let stats
    let monthlySpend = 0

    if (account.platform === 'meta') {
      campaigns = await metaGetCampaigns(accessToken, account.external_account_id)
      stats = await metaGetCampaignStats(accessToken, account.external_account_id)
      monthlySpend = await metaGetCurrentMonthSpend(accessToken, account.external_account_id)
    } else {
      const customerId = account.external_account_id
      const loginCustomerId = account.login_customer_id ?? undefined
      campaigns = await googleGetCampaigns(accessToken, customerId, loginCustomerId)
      stats = await googleGetCampaignStats(accessToken, customerId, loginCustomerId)
      monthlySpend = await googleGetCurrentMonthSpend(accessToken, customerId, loginCustomerId)
    }

    // ── Upsert campaigns ────────────────────────────────────────────────────────
    const now = new Date().toISOString()
    let campaignsSynced = 0

    if (campaigns.length > 0) {
      const { error: upsertErr } = await admin.from('campaigns').upsert(
        campaigns.map((c) => ({
          ad_account_id: adAccountId,
          workspace_id: account.workspace_id,
          platform: account.platform,
          external_id: c.externalId,
          name: c.name,
          status: c.status,
          objective: c.objective ?? null,
          daily_budget: c.dailyBudget ?? null,
          lifetime_budget: c.lifetimeBudget ?? null,
          start_date: c.startDate ?? null,
          end_date: c.endDate ?? null,
          last_synced_at: now,
        })),
        { onConflict: 'ad_account_id,external_id' }
      )
      if (upsertErr) {
        console.error('[sync] campaigns upsert error:', upsertErr)
        throw new Error(`Campaigns upsert failed: ${upsertErr.message}`)
      }
      campaignsSynced = campaigns.length
    }

    // ── Upsert campaign stats ────────────────────────────────────────────────────
    if (stats.length > 0) {
      // Resolve campaign UUIDs from external IDs
      const { data: campaignRows } = await admin
        .from('campaigns')
        .select('id, external_id')
        .eq('ad_account_id', adAccountId)

      const externalToUuid = Object.fromEntries(
        (campaignRows ?? []).map((c) => [c.external_id, c.id])
      )

      const statRows = stats
        .filter((s) => externalToUuid[s.campaignExternalId])
        .map((s) => ({
          campaign_id: externalToUuid[s.campaignExternalId],
          workspace_id: account.workspace_id,
          stat_date: s.date,
          spend: s.spend,
          impressions: s.impressions,
          clicks: s.clicks,
          conversions: s.conversions,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          platform_data: (s.platformData ?? null) as any,
        }))

      if (statRows.length > 0) {
        const { error: statsErr } = await admin.from('campaign_stats').upsert(statRows, { onConflict: 'campaign_id,stat_date' })
        if (statsErr) console.error('[sync] campaign_stats upsert error:', statsErr)
      }
    }

    // ── Sync ad groups (Google only) ─────────────────────────────────────────
    if (account.platform === 'google' && campaigns.length > 0) {
      try {
        const adGroups = await googleGetAdGroups(accessToken, account.external_account_id, account.login_customer_id ?? undefined)
        if (adGroups.length > 0) {
          const { data: campaignRows } = await admin
            .from('campaigns')
            .select('id, external_id')
            .eq('ad_account_id', adAccountId)

          const campaignExtToUuid = Object.fromEntries(
            (campaignRows ?? []).map((c) => [c.external_id, c.id])
          )

          const adGroupRows = adGroups
            .filter((ag) => campaignExtToUuid[ag.campaignExternalId])
            .map((ag) => ({
              campaign_id: campaignExtToUuid[ag.campaignExternalId],
              workspace_id: account.workspace_id,
              external_id: ag.externalId,
              name: ag.name,
              status: ag.status,
              default_cpc_micros: ag.defaultCpcMicros ?? null,
              updated_at: now,
            }))

          if (adGroupRows.length > 0) {
            await admin.from('ad_groups').upsert(adGroupRows, { onConflict: 'campaign_id,external_id' })
          }
        }
      } catch (e) {
        // Non-fatal — ad groups are supplementary data
        console.warn('[sync] ad_groups sync skipped:', e)
      }
    }

    // ── Update account metadata ────────────────────────────────────────────────
    await admin.from('ad_accounts').update({
      status: 'active',
      last_synced_at: now,
      last_error: null,
      last_error_type: null,
      monthly_spend: monthlySpend,
    }).eq('id', adAccountId)

    return { adAccountId, success: true, campaignsSynced }
  } catch (err) {
    const classified = classifyError(err)
    await markAccountError(admin, account, classified)
    return { adAccountId, success: false, campaignsSynced: 0, error: classified.message }
  }
}

export async function syncAllAccounts(workspaceId?: string) {
  const admin = createAdminClient()

  let query = admin
    .from('ad_accounts')
    .select('id')
    .not('access_token_enc', 'is', null)
    .neq('status', 'disconnected')

  if (workspaceId) query = query.eq('workspace_id', workspaceId)

  const { data: accounts } = await query
  if (!accounts?.length) return { synced: 0, errors: 0 }

  // Process in batches of 5
  let synced = 0
  let errors = 0
  const ids = accounts.map((a) => a.id)

  for (let i = 0; i < ids.length; i += 5) {
    const batch = ids.slice(i, i + 5)
    const results = await Promise.allSettled(batch.map((id) => syncAccount(id)))
    for (const r of results) {
      if (r.status === 'fulfilled' && r.value.success) synced++
      else errors++
    }
  }

  return { synced, errors }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function markAccountError(admin: ReturnType<typeof createAdminClient>, account: any, err: { type: string; message: string }) {
  await Promise.all([
    admin.from('ad_accounts').update({
      status: err.type === 'token_expired' ? 'expired' : 'error',
      last_error: err.message,
      last_error_type: err.type,
    }).eq('id', account.id),
    admin.from('sync_errors').insert({
      ad_account_id: account.id,
      workspace_id: account.workspace_id,
      error_type: err.type,
      error_message: err.message,
    }),
  ])
}
