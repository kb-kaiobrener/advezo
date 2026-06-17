import type { OAuthTokens, AdAccountInfo, Campaign, AdGroup, DailyStat } from './types'

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const GOOGLE_ADS_BASE = 'https://googleads.googleapis.com/v22'

// ─── OAuth ───────────────────────────────────────────────────────────────────

export function getGoogleOAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_ADS_CLIENT_ID!,
    redirect_uri: process.env.GOOGLE_ADS_REDIRECT_URI!,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/adwords',
    access_type: 'offline',
    prompt: 'consent',        // force refresh_token on every auth
    state,
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`
}

export async function googleExchangeCode(code: string): Promise<OAuthTokens> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_ADS_CLIENT_ID!,
      client_secret: process.env.GOOGLE_ADS_CLIENT_SECRET!,
      redirect_uri: process.env.GOOGLE_ADS_REDIRECT_URI!,
      grant_type: 'authorization_code',
    }),
  })
  const data = await res.json() as Record<string, unknown>
  if (!res.ok || data.error) throw new Error((data.error_description ?? data.error ?? 'Google token exchange failed') as string)
  return {
    accessToken: data.access_token as string,
    refreshToken: data.refresh_token as string | undefined,
    expiresAt: new Date(Date.now() + ((data.expires_in as number) ?? 3600) * 1000),
    scope: data.scope as string | undefined,
  }
}

export async function googleRefreshAccessToken(refreshToken: string): Promise<OAuthTokens> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: process.env.GOOGLE_ADS_CLIENT_ID!,
      client_secret: process.env.GOOGLE_ADS_CLIENT_SECRET!,
      grant_type: 'refresh_token',
    }),
  })
  const data = await res.json() as Record<string, unknown>
  if (!res.ok || data.error) throw new Error('Google token refresh failed')
  return {
    accessToken: data.access_token as string,
    expiresAt: new Date(Date.now() + ((data.expires_in as number) ?? 3600) * 1000),
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function adsHeaders(accessToken: string, loginCustomerId?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Authorization': `Bearer ${accessToken}`,
    'developer-token': process.env.GOOGLE_ADS_DEVELOPER_TOKEN!,
    'Content-Type': 'application/json',
  }
  if (loginCustomerId) headers['login-customer-id'] = loginCustomerId
  return headers
}

async function parseAdsJson(res: Response): Promise<Record<string, unknown>> {
  const ct = res.headers.get('content-type') ?? ''
  if (!ct.includes('application/json')) {
    const text = await res.text()
    throw new Error(`Google Ads API returned non-JSON (HTTP ${res.status}): ${text.slice(0, 200)}`)
  }
  return res.json() as Promise<Record<string, unknown>>
}

// ─── Account info ─────────────────────────────────────────────────────────────

export async function googleListAccessibleCustomers(accessToken: string): Promise<string[]> {
  const res = await fetch(`${GOOGLE_ADS_BASE}/customers:listAccessibleCustomers`, {
    headers: adsHeaders(accessToken),
  })
  const data = await parseAdsJson(res)
  if (!res.ok) {
    const errMsg = (data.error as Record<string, unknown>)?.message ?? JSON.stringify(data)
    throw new Error(`listAccessibleCustomers failed: ${errMsg}`)
  }
  const names = (data.resourceNames as string[]) ?? []
  // resource names are "customers/XXXXXXXXXX" — extract the numeric ID
  return names.map((n) => n.replace('customers/', ''))
}

export async function googleGetCustomerInfo(
  accessToken: string,
  customerId: string,
  loginCustomerId?: string | null,
): Promise<AdAccountInfo & { manager: boolean }> {
  const res = await fetch(`${GOOGLE_ADS_BASE}/customers/${customerId}/googleAds:search`, {
    method: 'POST',
    headers: adsHeaders(accessToken, loginCustomerId),
    body: JSON.stringify({
      query: `
        SELECT
          customer.id,
          customer.descriptive_name,
          customer.currency_code,
          customer.time_zone,
          customer.status,
          customer.manager
        FROM customer
        LIMIT 1
      `.trim(),
    }),
  })
  const data = await parseAdsJson(res)
  if (!res.ok) {
    const errMsg = (data.error as Record<string, unknown>)?.message ?? JSON.stringify(data)
    throw new Error(`Customer info failed: ${errMsg}`)
  }

  const rows = (data.results as Record<string, unknown>[]) ?? []
  const customer = (rows[0]?.customer ?? {}) as Record<string, unknown>

  return {
    externalId: String(customerId),
    name: (customer.descriptiveName as string) ?? `Customer ${customerId}`,
    status: mapGoogleCustomerStatus(customer.status as string),
    currency: customer.currencyCode as string | undefined,
    timezone: customer.timeZone as string | undefined,
    manager: (customer.manager as boolean) ?? false,
  }
}

// List non-manager child accounts of an MCC. Requires login-customer-id = mccCustomerId.
export async function googleListMCCChildAccounts(
  accessToken: string,
  mccCustomerId: string,
): Promise<AdAccountInfo[]> {
  const res = await fetch(`${GOOGLE_ADS_BASE}/customers/${mccCustomerId}/googleAds:search`, {
    method: 'POST',
    headers: adsHeaders(accessToken, mccCustomerId),
    body: JSON.stringify({
      query: `
        SELECT
          customer_client.id,
          customer_client.descriptive_name,
          customer_client.currency_code,
          customer_client.time_zone,
          customer_client.status,
          customer_client.manager
        FROM customer_client
        WHERE customer_client.manager = false
          AND customer_client.status = 'ENABLED'
      `.trim(),
    }),
  })
  const data = await parseAdsJson(res)
  if (!res.ok) {
    const errMsg = (data.error as Record<string, unknown>)?.message ?? JSON.stringify(data)
    throw new Error(`listMCCChildAccounts failed for ${mccCustomerId}: ${errMsg}`)
  }

  const rows = (data.results as Record<string, unknown>[]) ?? []
  return rows.map((row) => {
    const cc = row.customerClient as Record<string, unknown> ?? {}
    return {
      externalId: String(cc.id),
      name: (cc.descriptiveName as string) ?? `Customer ${cc.id}`,
      status: mapGoogleCustomerStatus(cc.status as string),
      currency: cc.currencyCode as string | undefined,
      timezone: cc.timeZone as string | undefined,
    }
  })
}

export async function googleGetCurrentMonthSpend(
  accessToken: string,
  customerId: string,
  loginCustomerId?: string | null,
): Promise<number> {
  const now = new Date()
  const firstDay = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const today = now.toISOString().split('T')[0]

  const res = await fetch(`${GOOGLE_ADS_BASE}/customers/${customerId}/googleAds:search`, {
    method: 'POST',
    headers: adsHeaders(accessToken, loginCustomerId),
    body: JSON.stringify({
      query: `
        SELECT metrics.cost_micros
        FROM customer
        WHERE segments.date BETWEEN '${firstDay}' AND '${today}'
      `.trim(),
    }),
  })
  const data = await parseAdsJson(res).catch(() => ({} as Record<string, unknown>))
  if (!res.ok) return 0
  const rows = (data.results as Record<string, unknown>[]) ?? []
  const totalMicros = rows.reduce((sum, r) => {
    const metrics = r.metrics as Record<string, unknown> ?? {}
    return sum + ((metrics.costMicros as number) ?? 0)
  }, 0)
  return totalMicros / 1_000_000
}

function mapGoogleCustomerStatus(status: string): AdAccountInfo['status'] {
  switch (status) {
    case 'ENABLED': return 'active'
    case 'SUSPENDED': return 'error'
    case 'CANCELLED': case 'CLOSED': return 'disconnected'
    default: return 'active'
  }
}

// ─── Campaign sync ─────────────────────────────────────────────────────────────

export async function googleGetCampaigns(
  accessToken: string,
  customerId: string,
  loginCustomerId?: string | null,
): Promise<Campaign[]> {
  const res = await fetch(`${GOOGLE_ADS_BASE}/customers/${customerId}/googleAds:search`, {
    method: 'POST',
    headers: adsHeaders(accessToken, loginCustomerId),
    body: JSON.stringify({
      query: `
        SELECT
          campaign.id,
          campaign.name,
          campaign.status,
          campaign.advertising_channel_type,
          campaign.start_date,
          campaign.end_date,
          campaign_budget.amount_micros
        FROM campaign
        WHERE campaign.status != 'REMOVED'
        ORDER BY campaign.id
        LIMIT 100
      `.trim(),
    }),
  })
  const data = await parseAdsJson(res)
  if (!res.ok) throw new Error(`getCampaigns failed: ${JSON.stringify((data.error as unknown) ?? data)}`)

  return ((data.results as Record<string, unknown>[]) ?? []).map((row) => {
    const c = row.campaign as Record<string, unknown> ?? {}
    const budget = row.campaignBudget as Record<string, unknown> ?? {}
    return {
      externalId: String(c.id),
      name: c.name as string,
      status: mapGoogleCampaignStatus(c.status as string),
      objective: c.advertisingChannelType as string | undefined,
      dailyBudget: budget.amountMicros ? (budget.amountMicros as number) / 1_000_000 : undefined,
      startDate: c.startDate as string | undefined,
      endDate: c.endDate as string | undefined,
    }
  })
}

function mapGoogleCampaignStatus(status: string): Campaign['status'] {
  switch (status) {
    case 'ENABLED': return 'active'
    case 'PAUSED': return 'paused'
    case 'REMOVED': return 'deleted'
    default: return 'unknown'
  }
}

export async function googleGetAdGroups(
  accessToken: string,
  customerId: string,
  loginCustomerId?: string | null,
): Promise<AdGroup[]> {
  const res = await fetch(`${GOOGLE_ADS_BASE}/customers/${customerId}/googleAds:search`, {
    method: 'POST',
    headers: adsHeaders(accessToken, loginCustomerId),
    body: JSON.stringify({
      query: `
        SELECT
          ad_group.id,
          ad_group.name,
          ad_group.status,
          ad_group.campaign,
          ad_group.cpc_bid_micros
        FROM ad_group
        WHERE ad_group.status != 'REMOVED'
          AND campaign.status != 'REMOVED'
        ORDER BY ad_group.campaign, ad_group.id
        LIMIT 500
      `.trim(),
    }),
  })
  const data = await parseAdsJson(res)
  if (!res.ok) throw new Error(`getAdGroups failed: ${JSON.stringify((data.error as unknown) ?? data)}`)

  return ((data.results as Record<string, unknown>[]) ?? []).map((row) => {
    const ag = row.adGroup as Record<string, unknown> ?? {}
    // campaign resource name: "customers/X/campaigns/Y" → extract Y
    const campaignName = ag.campaign as string ?? ''
    const campaignExternalId = campaignName.split('/').pop() ?? ''
    return {
      externalId: String(ag.id),
      campaignExternalId,
      name: ag.name as string,
      status: mapGoogleAdGroupStatus(ag.status as string),
      defaultCpcMicros: ag.cpcBidMicros as number | undefined,
    }
  })
}

function mapGoogleAdGroupStatus(status: string): AdGroup['status'] {
  switch (status) {
    case 'ENABLED': return 'active'
    case 'PAUSED': return 'paused'
    case 'REMOVED': return 'removed'
    default: return 'unknown'
  }
}

export async function googleGetCampaignStats(
  accessToken: string,
  customerId: string,
  loginCustomerId?: string | null,
): Promise<DailyStat[]> {
  const res = await fetch(`${GOOGLE_ADS_BASE}/customers/${customerId}/googleAds:search`, {
    method: 'POST',
    headers: adsHeaders(accessToken, loginCustomerId),
    body: JSON.stringify({
      query: `
        SELECT
          campaign.id,
          segments.date,
          metrics.cost_micros,
          metrics.impressions,
          metrics.clicks,
          metrics.conversions
        FROM campaign
        WHERE segments.date DURING LAST_30_DAYS
          AND campaign.status != 'REMOVED'
        ORDER BY segments.date DESC
        LIMIT 3000
      `.trim(),
    }),
  })
  const data = await parseAdsJson(res)
  if (!res.ok) throw new Error(`getCampaignStats failed: ${JSON.stringify((data.error as unknown) ?? data)}`)

  return ((data.results as Record<string, unknown>[]) ?? []).map((row) => {
    const c = row.campaign as Record<string, unknown> ?? {}
    const seg = row.segments as Record<string, unknown> ?? {}
    const met = row.metrics as Record<string, unknown> ?? {}
    return {
      campaignExternalId: String(c.id),
      date: seg.date as string,
      spend: ((met.costMicros as number) ?? 0) / 1_000_000,
      impressions: (met.impressions as number) ?? 0,
      clicks: (met.clicks as number) ?? 0,
      conversions: Math.round((met.conversions as number) ?? 0),
    }
  })
}
