import { createAdminClient } from '@/lib/supabase/admin'

export interface CampaignMetrics {
  id: string
  externalId: string
  name: string
  platform: string
  status: string
  spend: number
  impressions: number
  clicks: number
  conversions: number
  ctr: number
  cpc: number
  dailyBudget: number | null
}

export interface PlatformMetrics {
  spend: number
  impressions: number
  clicks: number
  conversions: number
  ctr: number
  cpc: number
  accountCount: number
}

export interface ReportMetrics {
  summary: {
    spend: number
    impressions: number
    clicks: number
    conversions: number
    ctr: number
    cpc: number
  }
  byPlatform: Partial<Record<string, PlatformMetrics>>
  campaigns: CampaignMetrics[]
}

export async function generateReportMetrics(
  clientId: string,
  workspaceId: string,
  periodStart: string,
  periodEnd: string,
  platforms: string[],
): Promise<ReportMetrics> {
  const admin = createAdminClient()

  // Fetch ad accounts for this client + platform filter
  let accountQuery = admin
    .from('ad_accounts')
    .select('id, platform')
    .eq('client_id', clientId)
    .eq('workspace_id', workspaceId)
    .neq('status', 'disconnected')

  if (platforms.length > 0) {
    accountQuery = accountQuery.in('platform', platforms as Array<'meta' | 'google'>)
  }

  const { data: accounts } = await accountQuery
  if (!accounts?.length) return emptyMetrics()

  const accountIds = accounts.map(a => a.id)
  const accountPlatformMap = Object.fromEntries(accounts.map(a => [a.id, a.platform]))

  // Fetch campaigns with their ad accounts
  const { data: campaigns } = await admin
    .from('campaigns')
    .select('id, ad_account_id, external_id, name, status, daily_budget, platform')
    .in('ad_account_id', accountIds)
    .neq('status', 'deleted')

  if (!campaigns?.length) return emptyMetrics()

  const campaignIds = campaigns.map(c => c.id)
  const campaignMap = Object.fromEntries(campaigns.map(c => [c.id, c]))

  // Aggregate campaign_stats for the period
  const { data: stats } = await admin
    .from('campaign_stats')
    .select('campaign_id, spend, impressions, clicks, conversions')
    .in('campaign_id', campaignIds)
    .gte('stat_date', periodStart)
    .lte('stat_date', periodEnd)

  // Aggregate per campaign
  const statsByCampaign: Record<string, { spend: number; impressions: number; clicks: number; conversions: number }> = {}
  for (const s of stats ?? []) {
    if (!statsByCampaign[s.campaign_id]) {
      statsByCampaign[s.campaign_id] = { spend: 0, impressions: 0, clicks: 0, conversions: 0 }
    }
    statsByCampaign[s.campaign_id].spend += s.spend ?? 0
    statsByCampaign[s.campaign_id].impressions += s.impressions ?? 0
    statsByCampaign[s.campaign_id].clicks += s.clicks ?? 0
    statsByCampaign[s.campaign_id].conversions += s.conversions ?? 0
  }

  // Build campaign metrics list (only campaigns with at least some data or active status)
  const campaignMetrics: CampaignMetrics[] = campaigns
    .map(c => {
      const s = statsByCampaign[c.id] ?? { spend: 0, impressions: 0, clicks: 0, conversions: 0 }
      const ctr = s.impressions > 0 ? (s.clicks / s.impressions) * 100 : 0
      const cpc = s.clicks > 0 ? s.spend / s.clicks : 0
      return {
        id: c.id,
        externalId: c.external_id,
        name: c.name,
        platform: c.platform ?? accountPlatformMap[c.ad_account_id] ?? 'unknown',
        status: c.status,
        spend: s.spend,
        impressions: s.impressions,
        clicks: s.clicks,
        conversions: s.conversions,
        ctr,
        cpc,
        dailyBudget: c.daily_budget,
      }
    })
    .filter(c => c.spend > 0 || c.status === 'active')
    .sort((a, b) => b.spend - a.spend)

  // Build platform breakdown
  const byPlatform: Partial<Record<string, PlatformMetrics>> = {}
  const platformAccountCount: Record<string, Set<string>> = {}

  for (const c of campaignMetrics) {
    if (!byPlatform[c.platform]) {
      byPlatform[c.platform] = { spend: 0, impressions: 0, clicks: 0, conversions: 0, ctr: 0, cpc: 0, accountCount: 0 }
      platformAccountCount[c.platform] = new Set()
    }
    const p = byPlatform[c.platform]!
    p.spend += c.spend
    p.impressions += c.impressions
    p.clicks += c.clicks
    p.conversions += c.conversions
  }

  for (const c of campaigns) {
    const platform = c.platform ?? accountPlatformMap[c.ad_account_id] ?? 'unknown'
    if (!platformAccountCount[platform]) platformAccountCount[platform] = new Set()
    platformAccountCount[platform].add(c.ad_account_id)
  }

  // Compute derived metrics per platform
  for (const [platform, p] of Object.entries(byPlatform)) {
    if (!p) continue
    p.ctr = p.impressions > 0 ? (p.clicks / p.impressions) * 100 : 0
    p.cpc = p.clicks > 0 ? p.spend / p.clicks : 0
    p.accountCount = platformAccountCount[platform]?.size ?? 0
  }

  // Overall summary
  const totalSpend = campaignMetrics.reduce((s, c) => s + c.spend, 0)
  const totalImpressions = campaignMetrics.reduce((s, c) => s + c.impressions, 0)
  const totalClicks = campaignMetrics.reduce((s, c) => s + c.clicks, 0)
  const totalConversions = campaignMetrics.reduce((s, c) => s + c.conversions, 0)

  return {
    summary: {
      spend: totalSpend,
      impressions: totalImpressions,
      clicks: totalClicks,
      conversions: totalConversions,
      ctr: totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0,
      cpc: totalClicks > 0 ? totalSpend / totalClicks : 0,
    },
    byPlatform,
    campaigns: campaignMetrics.slice(0, 50), // store top 50 campaigns
  }
}

function emptyMetrics(): ReportMetrics {
  return {
    summary: { spend: 0, impressions: 0, clicks: 0, conversions: 0, ctr: 0, cpc: 0 },
    byPlatform: {},
    campaigns: [],
  }
}
