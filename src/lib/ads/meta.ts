import type { OAuthTokens, AdAccountInfo, Campaign, DailyStat } from './types'

const GRAPH_VERSION = 'v21.0'
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`

// ─── OAuth ───────────────────────────────────────────────────────────────────

export function getMetaOAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.META_APP_ID!,
    redirect_uri: process.env.META_REDIRECT_URI!,
    scope: 'ads_read,ads_management,business_management',
    response_type: 'code',
    state,
  })
  return `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth?${params}`
}

export async function metaExchangeCode(code: string): Promise<OAuthTokens> {
  const params = new URLSearchParams({
    client_id: process.env.META_APP_ID!,
    client_secret: process.env.META_APP_SECRET!,
    redirect_uri: process.env.META_REDIRECT_URI!,
    code,
  })
  const res = await fetch(`${GRAPH_BASE}/oauth/access_token?${params}`)
  const data = await res.json() as Record<string, unknown>
  if (!res.ok || data.error) throw new Error((data.error as Record<string,string>)?.message ?? 'Meta token exchange failed')

  const shortLived = data.access_token as string

  // Exchange for long-lived token (~60 days)
  const llParams = new URLSearchParams({
    grant_type: 'fb_exchange_token',
    client_id: process.env.META_APP_ID!,
    client_secret: process.env.META_APP_SECRET!,
    fb_exchange_token: shortLived,
  })
  const llRes = await fetch(`${GRAPH_BASE}/oauth/access_token?${llParams}`)
  const llData = await llRes.json() as Record<string, unknown>
  if (!llRes.ok || llData.error) throw new Error('Meta long-lived token exchange failed')

  const expiresIn = (llData.expires_in as number) ?? 5183944 // ~60 days
  return {
    accessToken: llData.access_token as string,
    expiresAt: new Date(Date.now() + expiresIn * 1000),
    scope: data.scope as string | undefined,
  }
}

export async function metaExtendToken(accessToken: string): Promise<OAuthTokens> {
  const params = new URLSearchParams({
    grant_type: 'fb_exchange_token',
    client_id: process.env.META_APP_ID!,
    client_secret: process.env.META_APP_SECRET!,
    fb_exchange_token: accessToken,
  })
  const res = await fetch(`${GRAPH_BASE}/oauth/access_token?${params}`)
  const data = await res.json() as Record<string, unknown>
  if (!res.ok || data.error) throw new Error('Meta token extension failed')
  const expiresIn = (data.expires_in as number) ?? 5183944
  return {
    accessToken: data.access_token as string,
    expiresAt: new Date(Date.now() + expiresIn * 1000),
  }
}

// ─── Account info ─────────────────────────────────────────────────────────────

export async function metaGetAdAccounts(accessToken: string): Promise<AdAccountInfo[]> {
  const params = new URLSearchParams({
    fields: 'id,name,account_status,currency,timezone_name,amount_spent,spend_cap',
    limit: '50',
    access_token: accessToken,
  })
  const res = await fetch(`${GRAPH_BASE}/me/adaccounts?${params}`)
  const data = await res.json() as Record<string, unknown>
  if (!res.ok || data.error) throw new Error((data.error as Record<string,string>)?.message ?? 'Failed to fetch ad accounts')

  const accounts = (data.data as Record<string, unknown>[]) ?? []
  return accounts.map((a) => ({
    externalId: a.id as string,        // format: "act_XXXXXXXXXX"
    name: a.name as string,
    status: mapMetaAccountStatus(a.account_status as number),
    currency: a.currency as string | undefined,
    timezone: a.timezone_name as string | undefined,
    monthlySpend: a.amount_spent ? parseFloat(a.amount_spent as string) / 100 : undefined,
    monthlyBudget: a.spend_cap ? parseFloat(a.spend_cap as string) / 100 : undefined,
  }))
}

function mapMetaAccountStatus(status: number): AdAccountInfo['status'] {
  // Meta account_status: 1=ACTIVE, 2=DISABLED, 3=UNSETTLED, 7=PENDING_RISK_REVIEW,
  // 8=PENDING_SETTLEMENT, 9=IN_GRACE_PERIOD, 100=PENDING_CLOSURE, 101=CLOSED, 201=ANY_ACTIVE
  if (status === 1 || status === 201) return 'active'
  if (status === 2 || status === 101 || status === 100) return 'disconnected'
  return 'error'
}

export async function metaGetCurrentMonthSpend(
  accessToken: string,
  accountId: string, // format "act_XXXXXXXXXX"
): Promise<number> {
  const params = new URLSearchParams({
    fields: 'spend',
    date_preset: 'this_month',
    access_token: accessToken,
  })
  const res = await fetch(`${GRAPH_BASE}/${accountId}/insights?${params}`)
  const data = await res.json() as Record<string, unknown>
  if (!res.ok || data.error) return 0
  const rows = (data.data as Record<string, string>[]) ?? []
  return rows.reduce((sum, r) => sum + parseFloat(r.spend ?? '0'), 0)
}

// ─── Campaign sync ─────────────────────────────────────────────────────────────

export async function metaGetCampaigns(
  accessToken: string,
  accountId: string,
): Promise<Campaign[]> {
  const params = new URLSearchParams({
    fields: 'id,name,status,objective,daily_budget,lifetime_budget,start_time,stop_time',
    limit: '100',
    access_token: accessToken,
  })
  const res = await fetch(`${GRAPH_BASE}/${accountId}/campaigns?${params}`)
  const data = await res.json() as Record<string, unknown>
  if (!res.ok || data.error) throw new Error((data.error as Record<string,string>)?.message ?? 'Failed to fetch campaigns')

  return ((data.data as Record<string, unknown>[]) ?? []).map((c) => ({
    externalId: c.id as string,
    name: c.name as string,
    status: mapMetaCampaignStatus(c.status as string),
    objective: c.objective as string | undefined,
    dailyBudget: c.daily_budget ? parseFloat(c.daily_budget as string) / 100 : undefined,
    lifetimeBudget: c.lifetime_budget ? parseFloat(c.lifetime_budget as string) / 100 : undefined,
    startDate: c.start_time ? (c.start_time as string).split('T')[0] : undefined,
    endDate: c.stop_time ? (c.stop_time as string).split('T')[0] : undefined,
  }))
}

function mapMetaCampaignStatus(status: string): Campaign['status'] {
  switch (status) {
    case 'ACTIVE': return 'active'
    case 'PAUSED': return 'paused'
    case 'ARCHIVED': return 'archived'
    case 'DELETED': return 'deleted'
    default: return 'unknown'
  }
}

function getConversionCount(actions: Record<string, string>[]): number {
  const find = (type: string) => actions.find((a) => a.action_type === type)
  const val = (a: Record<string, string> | undefined) => parseInt(a?.value ?? '0', 10)

  // Each category: pick the most-specific type, never sum synonyms
  const purchases = val(find('offsite_conversion.fb_pixel_purchase') ?? find('purchase'))
  const leads = val(find('offsite_conversion.fb_pixel_lead') ?? find('lead') ?? find('onsite_conversion.lead_grouped'))
  const messages = val(find('onsite_conversion.messaging_conversation_started_7d') ?? find('onsite_conversion.messaging_first_reply'))
  const registrations = val(find('offsite_conversion.fb_pixel_complete_registration') ?? find('complete_registration'))
  const applications = val(find('submit_application'))

  return purchases + leads + messages + registrations + applications
}

export async function metaGetCampaignStats(
  accessToken: string,
  accountId: string,
): Promise<DailyStat[]> {
  const params = new URLSearchParams({
    level: 'campaign',
    fields: 'campaign_id,spend,impressions,clicks,actions,action_values',
    date_preset: 'last_30d',
    time_increment: '1',
    limit: '500',
    access_token: accessToken,
  })
  const res = await fetch(`${GRAPH_BASE}/${accountId}/insights?${params}`)
  const data = await res.json() as Record<string, unknown>
  if (!res.ok || data.error) throw new Error((data.error as Record<string,string>)?.message ?? 'Failed to fetch insights')

  return ((data.data as Record<string, unknown>[]) ?? []).map((row) => {
    const actions = (row.actions as Record<string, string>[] | undefined) ?? []
    const actionValues = (row.action_values as Record<string, string>[] | undefined) ?? []

    return {
      campaignExternalId: row.campaign_id as string,
      date: row.date_start as string,
      spend: parseFloat(row.spend as string ?? '0'),
      impressions: parseInt(row.impressions as string ?? '0', 10),
      clicks: parseInt(row.clicks as string ?? '0', 10),
      conversions: getConversionCount(actions),
      platformData: { actions, action_values: actionValues },
    }
  })
}
