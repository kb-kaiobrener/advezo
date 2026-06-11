import { createAdminClient } from '@/lib/supabase/admin'

const DEFAULT_THRESHOLDS = [80, 90, 100]
const DEFAULT_INACTIVE_DAYS = 7
const TOKEN_EXPIRY_WARNING_DAYS = 7

export interface AlertEvaluationResult {
  accountsChecked: number
  alertsCreated: number
}

export async function evaluateAlerts(workspaceId?: string): Promise<AlertEvaluationResult> {
  const admin = createAdminClient()

  // Fetch all active/error accounts that should be evaluated
  let query = admin
    .from('ad_accounts')
    .select('id, workspace_id, platform, account_name, external_account_id, status, monthly_spend, monthly_budget, token_expires_at')
    .neq('status', 'disconnected')

  if (workspaceId) query = query.eq('workspace_id', workspaceId)

  const { data: accounts } = await query
  if (!accounts?.length) return { accountsChecked: 0, alertsCreated: 0 }

  // Fetch alert configs for all relevant accounts
  const accountIds = accounts.map(a => a.id)
  const { data: configs } = await admin
    .from('alert_configs')
    .select('ad_account_id, spend_pct_thresholds, inactive_days_threshold, enabled')
    .in('ad_account_id', accountIds)

  const configMap = Object.fromEntries((configs ?? []).map(c => [c.ad_account_id, c]))

  // Fetch spend data for inactive detection (last max(inactive_days_threshold) days)
  const maxInactiveDays = Math.max(
    DEFAULT_INACTIVE_DAYS,
    ...Object.values(configMap).map(c => c.inactive_days_threshold)
  )
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - maxInactiveDays)
  const cutoffStr = cutoff.toISOString().split('T')[0]

  // Get campaigns for all accounts
  const { data: campaignRows } = await admin
    .from('campaigns')
    .select('id, ad_account_id')
    .in('ad_account_id', accountIds)
    .neq('status', 'deleted')

  const campaignIds = (campaignRows ?? []).map(c => c.id)
  const campaignToAccount = Object.fromEntries(
    (campaignRows ?? []).map(c => [c.id, c.ad_account_id])
  )

  // Get recent spend per account
  const recentSpendByAccount: Record<string, number> = {}
  if (campaignIds.length > 0) {
    const { data: stats } = await admin
      .from('campaign_stats')
      .select('campaign_id, spend')
      .in('campaign_id', campaignIds)
      .gte('stat_date', cutoffStr)

    for (const s of stats ?? []) {
      const accountId = campaignToAccount[s.campaign_id]
      if (!accountId) continue
      recentSpendByAccount[accountId] = (recentSpendByAccount[accountId] ?? 0) + (s.spend ?? 0)
    }
  }

  const period = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
  const today = new Date().toISOString().split('T')[0]

  type AlertRow = {
    ad_account_id: string
    workspace_id: string
    type: 'spend_threshold' | 'inactive' | 'token_expiring' | 'error'
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    payload: any
    dedup_key: string
  }
  const toInsert: AlertRow[] = []

  for (const account of accounts) {
    const config = configMap[account.id]
    const enabled = config?.enabled ?? true
    if (!enabled) continue

    const thresholds = config?.spend_pct_thresholds ?? DEFAULT_THRESHOLDS
    const inactiveDays = config?.inactive_days_threshold ?? DEFAULT_INACTIVE_DAYS

    // ── Spend threshold alerts ─────────────────────────────────────────────────
    const spend = account.monthly_spend ?? 0
    const budget = account.monthly_budget ?? 0
    if (budget > 0) {
      const currentPct = Math.round((spend / budget) * 100)
      for (const threshold of thresholds) {
        if (currentPct >= threshold) {
          toInsert.push({
            ad_account_id: account.id,
            workspace_id: account.workspace_id,
            type: 'spend_threshold',
            payload: { threshold_pct: threshold, current_pct: currentPct, period, spend, budget },
            dedup_key: `spend_threshold:${account.id}:${threshold}:${period}`,
          })
        }
      }
    }

    // ── Inactive account alert ─────────────────────────────────────────────────
    if (account.status === 'active') {
      const recentSpend = recentSpendByAccount[account.id] ?? 0
      if (recentSpend < 0.01) {
        toInsert.push({
          ad_account_id: account.id,
          workspace_id: account.workspace_id,
          type: 'inactive',
          payload: { inactive_days: inactiveDays, last_spend_check: today },
          dedup_key: `inactive:${account.id}:${today}`,
        })
      }
    }

    // ── Token expiring alert ───────────────────────────────────────────────────
    if (account.token_expires_at && account.status !== 'expired') {
      const daysUntilExpiry = (new Date(account.token_expires_at).getTime() - Date.now()) / 86400000
      if (daysUntilExpiry <= TOKEN_EXPIRY_WARNING_DAYS && daysUntilExpiry > 0) {
        const daysRounded = Math.ceil(daysUntilExpiry)
        toInsert.push({
          ad_account_id: account.id,
          workspace_id: account.workspace_id,
          type: 'token_expiring',
          payload: { days_remaining: daysRounded, expires_at: account.token_expires_at },
          dedup_key: `token_expiring:${account.id}:${period}`,
        })
      }
    }
  }

  if (toInsert.length === 0) {
    return { accountsChecked: accounts.length, alertsCreated: 0 }
  }

  // Upsert with dedup_key as conflict target — do nothing on conflict (alert already exists)
  const { error } = await admin
    .from('alert_events')
    .upsert(toInsert, { onConflict: 'ad_account_id,dedup_key', ignoreDuplicates: true })

  if (error) console.error('[evaluateAlerts] upsert error:', error)

  return { accountsChecked: accounts.length, alertsCreated: toInsert.length }
}
