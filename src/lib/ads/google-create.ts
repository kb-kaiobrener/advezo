const GOOGLE_ADS_BASE = 'https://googleads.googleapis.com/v18'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface GoogleBudgetInput {
  name: string
  amountMicros: number    // budget amount × 1,000,000
  deliveryMethod?: 'STANDARD' | 'ACCELERATED'
}

export interface GoogleCampaignInput {
  name: string
  advertisingChannelType: 'SEARCH' | 'DISPLAY' | 'VIDEO' | 'SHOPPING' | 'SMART'
  budgetResourceName: string
  status: 'ENABLED' | 'PAUSED'
  startDate?: string      // YYYYMMDD
  endDate?: string
  targetGoogleSearch?: boolean
  targetSearchNetwork?: boolean
  targetContentNetwork?: boolean
}

export interface GoogleAdGroupInput {
  campaignResourceName: string
  name: string
  status: 'ENABLED' | 'PAUSED'
  cpcBidMicros?: number
}

export interface GoogleRSAInput {
  adGroupResourceName: string
  finalUrls: string[]
  headlines: string[]      // 3–15 items, max 30 chars each
  descriptions: string[]   // 2–4 items, max 90 chars each
  path1?: string           // display URL path 1 (max 15 chars)
  path2?: string
  status: 'ENABLED' | 'PAUSED'
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function adsHeaders(accessToken: string) {
  return {
    'Authorization': `Bearer ${accessToken}`,
    'developer-token': process.env.GOOGLE_ADS_DEVELOPER_TOKEN!,
    'Content-Type': 'application/json',
  }
}

async function mutate<T = Record<string, unknown>>(
  accessToken: string,
  customerId: string,
  resource: string,
  operations: unknown[],
): Promise<T> {
  const res = await fetch(`${GOOGLE_ADS_BASE}/customers/${customerId}/${resource}:mutate`, {
    method: 'POST',
    headers: adsHeaders(accessToken),
    body: JSON.stringify({ operations }),
  })
  const data = await res.json() as Record<string, unknown>
  if (!res.ok) {
    const err = data.error as Record<string, unknown> | undefined
    const details = err?.message ?? JSON.stringify(data).slice(0, 300)
    throw new Error(`Google Ads mutate ${resource} failed: ${details}`)
  }
  return data as T
}

// ─── Campaign Budget ──────────────────────────────────────────────────────────

export async function googleCreateCampaignBudget(
  accessToken: string,
  customerId: string,
  input: GoogleBudgetInput,
): Promise<string> {
  const data = await mutate<{ results: { resourceName: string }[] }>(
    accessToken, customerId, 'campaignBudgets',
    [{ create: {
      name: input.name,
      deliveryMethod: input.deliveryMethod ?? 'STANDARD',
      amountMicros: String(input.amountMicros),
    }}],
  )
  return data.results[0].resourceName
}

// ─── Campaign ─────────────────────────────────────────────────────────────────

export async function googleCreateCampaign(
  accessToken: string,
  customerId: string,
  input: GoogleCampaignInput,
): Promise<{ resourceName: string; id: string }> {
  const networkSettings: Record<string, boolean> = {}
  if (input.advertisingChannelType === 'SEARCH') {
    networkSettings.targetGoogleSearch = input.targetGoogleSearch ?? true
    networkSettings.targetSearchNetwork = input.targetSearchNetwork ?? true
    networkSettings.targetContentNetwork = input.targetContentNetwork ?? false
  }

  const campaign: Record<string, unknown> = {
    name: input.name,
    advertisingChannelType: input.advertisingChannelType,
    campaignBudget: input.budgetResourceName,
    status: input.status,
    manualCpc: {},
    networkSettings,
  }
  if (input.startDate) campaign.startDate = input.startDate
  if (input.endDate) campaign.endDate = input.endDate

  const data = await mutate<{ results: { resourceName: string }[] }>(
    accessToken, customerId, 'campaigns', [{ create: campaign }],
  )
  const resourceName = data.results[0].resourceName
  const id = resourceName.split('/').pop() ?? ''
  return { resourceName, id }
}

// ─── Ad Group ─────────────────────────────────────────────────────────────────

export async function googleCreateAdGroup(
  accessToken: string,
  customerId: string,
  input: GoogleAdGroupInput,
): Promise<{ resourceName: string; id: string }> {
  const adGroup: Record<string, unknown> = {
    name: input.name,
    campaign: input.campaignResourceName,
    status: input.status,
    type: 'SEARCH_STANDARD',
  }
  if (input.cpcBidMicros) adGroup.cpcBidMicros = String(input.cpcBidMicros)

  const data = await mutate<{ results: { resourceName: string }[] }>(
    accessToken, customerId, 'adGroups', [{ create: adGroup }],
  )
  const resourceName = data.results[0].resourceName
  const id = resourceName.split('/').pop() ?? ''
  return { resourceName, id }
}

// ─── Keywords ─────────────────────────────────────────────────────────────────

export async function googleCreateKeywords(
  accessToken: string,
  customerId: string,
  adGroupResourceName: string,
  keywords: { text: string; matchType: 'BROAD' | 'PHRASE' | 'EXACT' }[],
): Promise<void> {
  if (keywords.length === 0) return
  const operations = keywords.map(kw => ({
    create: {
      adGroup: adGroupResourceName,
      status: 'ENABLED',
      keyword: { text: kw.text, matchType: kw.matchType },
    },
  }))
  await mutate(accessToken, customerId, 'adGroupCriteria', operations)
}

// ─── Responsive Search Ad ──────────────────────────────────────────────────────

export async function googleCreateResponsiveSearchAd(
  accessToken: string,
  customerId: string,
  input: GoogleRSAInput,
): Promise<string> {
  const headlines = input.headlines.slice(0, 15).map(text => ({ text }))
  const descriptions = input.descriptions.slice(0, 4).map(text => ({ text }))

  const ad: Record<string, unknown> = {
    finalUrls: input.finalUrls,
    responsiveSearchAd: { headlines, descriptions },
  }
  if (input.path1) ad.path1 = input.path1
  if (input.path2) ad.path2 = input.path2

  const data = await mutate<{ results: { resourceName: string }[] }>(
    accessToken, customerId, 'adGroupAds',
    [{ create: {
      adGroup: input.adGroupResourceName,
      status: input.status,
      ad,
    }}],
  )
  return data.results[0].resourceName
}

// ─── Convenience: full Google campaign publish ────────────────────────────────

export interface GooglePublishInput {
  customerId: string
  budget: Omit<GoogleBudgetInput, never>
  campaign: Omit<GoogleCampaignInput, 'budgetResourceName'>
  adGroup: Omit<GoogleAdGroupInput, 'campaignResourceName'>
  keywords: { text: string; matchType: 'BROAD' | 'PHRASE' | 'EXACT' }[]
  rsa: Omit<GoogleRSAInput, 'adGroupResourceName'>
}

export interface GooglePublishResult {
  budgetResourceName: string
  campaignResourceName: string
  campaignId: string
  adGroupResourceName: string
  adGroupId: string
  adResourceName: string
}

export async function googlePublishCampaign(
  accessToken: string,
  input: GooglePublishInput,
): Promise<GooglePublishResult> {
  const budgetResourceName = await googleCreateCampaignBudget(
    accessToken, input.customerId, input.budget,
  )

  const { resourceName: campaignResourceName, id: campaignId } = await googleCreateCampaign(
    accessToken, input.customerId, { ...input.campaign, budgetResourceName },
  )

  const { resourceName: adGroupResourceName, id: adGroupId } = await googleCreateAdGroup(
    accessToken, input.customerId, { ...input.adGroup, campaignResourceName },
  )

  if (input.keywords.length > 0) {
    await googleCreateKeywords(accessToken, input.customerId, adGroupResourceName, input.keywords)
  }

  const adResourceName = await googleCreateResponsiveSearchAd(
    accessToken, input.customerId, { ...input.rsa, adGroupResourceName },
  )

  return { budgetResourceName, campaignResourceName, campaignId, adGroupResourceName, adGroupId, adResourceName }
}
