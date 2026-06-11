import { createClient } from '@/lib/supabase/server'
import type { Metadata } from 'next'
import { MonitorClient } from './monitor-client'

export const metadata: Metadata = { title: 'Monitor de Verbas' }

export default async function MonitorPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: workspaceId } = await params
  const supabase = await createClient()

  const [
    { data: accounts },
    { data: clients },
    { data: alertEvents },
    { data: alertConfigs },
  ] = await Promise.all([
    supabase
      .from('ad_accounts')
      .select('id, platform, external_account_id, account_name, status, monthly_spend, monthly_budget, account_currency, last_synced_at, last_error, last_error_type, token_expires_at, client_id')
      .eq('workspace_id', workspaceId)
      .neq('status', 'disconnected')
      .order('platform'),

    supabase
      .from('clients')
      .select('id, name')
      .eq('workspace_id', workspaceId)
      .eq('status', 'active'),

    supabase
      .from('alert_events')
      .select('id, ad_account_id, type, payload, created_at, acknowledged_at')
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
      .limit(100),

    supabase
      .from('alert_configs')
      .select('ad_account_id, spend_pct_thresholds, inactive_days_threshold, enabled')
      .eq('workspace_id', workspaceId),
  ])

  const accountIds = accounts?.map(a => a.id) ?? []

  const thirtyDaysAgoStr = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  const sevenDaysAgoStr = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

  const { data: campaignRows } = accountIds.length > 0
    ? await supabase
        .from('campaigns')
        .select('id, ad_account_id')
        .in('ad_account_id', accountIds)
        .neq('status', 'deleted')
    : { data: [] }

  const campaignIds = (campaignRows ?? []).map(c => c.id)
  const campaignToAccount = Object.fromEntries(
    (campaignRows ?? []).map(c => [c.id, c.ad_account_id])
  )

  // Single 30d query covers both 7d projection and view stats
  const { data: statsLast30d } = campaignIds.length > 0
    ? await supabase
        .from('campaign_stats')
        .select('campaign_id, spend, impressions, clicks, conversions, stat_date')
        .in('campaign_id', campaignIds)
        .gte('stat_date', thirtyDaysAgoStr)
    : { data: [] }

  const spendLast7dByAccount: Record<string, number> = {}
  const stats30dByAccount: Record<string, { spend: number; impressions: number; clicks: number; conversions: number }> = {}

  for (const s of statsLast30d ?? []) {
    const accountId = campaignToAccount[s.campaign_id]
    if (!accountId) continue

    if (!stats30dByAccount[accountId]) {
      stats30dByAccount[accountId] = { spend: 0, impressions: 0, clicks: 0, conversions: 0 }
    }
    stats30dByAccount[accountId].spend += s.spend ?? 0
    stats30dByAccount[accountId].impressions += s.impressions ?? 0
    stats30dByAccount[accountId].clicks += s.clicks ?? 0
    stats30dByAccount[accountId].conversions += s.conversions ?? 0

    if (s.stat_date >= sevenDaysAgoStr) {
      spendLast7dByAccount[accountId] = (spendLast7dByAccount[accountId] ?? 0) + (s.spend ?? 0)
    }
  }

  const dailyAvgByAccount: Record<string, number> = {}
  for (const [accountId, total] of Object.entries(spendLast7dByAccount)) {
    dailyAvgByAccount[accountId] = total / 7
  }

  const now = new Date()
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const daysRemaining = daysInMonth - now.getDate()

  const configMap = Object.fromEntries((alertConfigs ?? []).map(c => [c.ad_account_id, c]))

  const { data: savedViews } = await supabase
    .from('account_views')
    .select('id, name, account_ids, columns, created_at, updated_at')
    .eq('workspace_id', workspaceId)
    .order('created_at')

  return (
    <MonitorClient
      accounts={accounts ?? []}
      clients={clients ?? []}
      alertEvents={alertEvents ?? []}
      configMap={configMap}
      dailyAvgByAccount={dailyAvgByAccount}
      daysRemaining={daysRemaining}
      workspaceId={workspaceId}
      savedViews={savedViews ?? []}
      stats30dByAccount={stats30dByAccount}
    />
  )
}
