const GRAPH_VERSION = 'v21.0'
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`

// ─── Types ────────────────────────────────────────────────────────────────────

export interface MetaCampaignInput {
  name: string
  objective: string          // OUTCOME_AWARENESS | OUTCOME_TRAFFIC | OUTCOME_LEADS | OUTCOME_SALES | ...
  status: 'ACTIVE' | 'PAUSED'
  dailyBudgetCents?: number  // mutually exclusive with lifetimeBudgetCents
  lifetimeBudgetCents?: number
}

export interface MetaAdSetInput {
  campaignId: string
  name: string
  optimizationGoal: string   // REACH | LINK_CLICKS | LEAD_GENERATION | CONVERSIONS | ...
  billingEvent: string       // IMPRESSIONS | LINK_CLICKS
  bidAmountCents?: number    // optional target CPA/CPC in cents
  dailyBudgetCents?: number
  lifetimeBudgetCents?: number
  startTime?: string         // ISO timestamp
  endTime?: string
  targeting: MetaTargeting
  status: 'ACTIVE' | 'PAUSED'
}

export interface MetaTargeting {
  ageMin?: number
  ageMax?: number
  genderIds?: number[]  // 1=male, 2=female, omit for all
  geoLocations: { countries: string[] }
  interests?: { id: string; name: string }[]
}

export interface MetaAdCreativeInput {
  name: string
  pageId: string
  imageHash?: string
  videoId?: string
  message: string        // primary text
  headline: string
  description?: string
  linkUrl: string
  callToActionType?: string  // LEARN_MORE | SHOP_NOW | SIGN_UP | ...
}

export interface MetaAdInput {
  campaignId: string
  adSetId: string
  creativeId: string
  name: string
  status: 'ACTIVE' | 'PAUSED'
}

// ─── API helpers ──────────────────────────────────────────────────────────────

async function graphPost<T = Record<string, unknown>>(
  path: string,
  body: Record<string, unknown>,
  accessToken: string,
): Promise<T> {
  const res = await fetch(`${GRAPH_BASE}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, access_token: accessToken }),
  })
  const data = await res.json() as Record<string, unknown>
  if (!res.ok || data.error) {
    const err = data.error as Record<string, unknown> | undefined
    throw new Error(err?.message as string ?? `Meta API error on ${path}: ${res.status}`)
  }
  return data as T
}

// ─── Campaign ─────────────────────────────────────────────────────────────────

export async function metaCreateCampaign(
  accessToken: string,
  accountId: string,
  input: MetaCampaignInput,
): Promise<string> {
  const body: Record<string, unknown> = {
    name: input.name,
    objective: input.objective,
    status: input.status,
    special_ad_categories: [],
  }
  if (input.dailyBudgetCents) body.daily_budget = String(input.dailyBudgetCents)
  if (input.lifetimeBudgetCents) body.lifetime_budget = String(input.lifetimeBudgetCents)

  const data = await graphPost<{ id: string }>(`${accountId}/campaigns`, body, accessToken)
  return data.id
}

// ─── Ad Set ───────────────────────────────────────────────────────────────────

export async function metaCreateAdSet(
  accessToken: string,
  accountId: string,
  input: MetaAdSetInput,
): Promise<string> {
  const targeting: Record<string, unknown> = {
    geo_locations: input.targeting.geoLocations,
  }
  if (input.targeting.ageMin) targeting.age_min = input.targeting.ageMin
  if (input.targeting.ageMax) targeting.age_max = input.targeting.ageMax
  if (input.targeting.genderIds?.length) targeting.genders = input.targeting.genderIds
  if (input.targeting.interests?.length) targeting.flexible_spec = [{ interests: input.targeting.interests }]

  const body: Record<string, unknown> = {
    campaign_id: input.campaignId,
    name: input.name,
    optimization_goal: input.optimizationGoal,
    billing_event: input.billingEvent,
    targeting,
    status: input.status,
  }
  if (input.bidAmountCents) body.bid_amount = String(input.bidAmountCents)
  if (input.dailyBudgetCents) body.daily_budget = String(input.dailyBudgetCents)
  if (input.lifetimeBudgetCents) body.lifetime_budget = String(input.lifetimeBudgetCents)
  if (input.startTime) body.start_time = input.startTime
  if (input.endTime) body.end_time = input.endTime

  const data = await graphPost<{ id: string }>(`${accountId}/adsets`, body, accessToken)
  return data.id
}

// ─── Image upload ─────────────────────────────────────────────────────────────

export async function metaUploadImage(
  accessToken: string,
  accountId: string,
  imageBytes: Buffer,
  fileName: string,
  mimeType: string,
): Promise<string> {
  const fd = new FormData()
  fd.append('access_token', accessToken)
  fd.append('source', new Blob([new Uint8Array(imageBytes)], { type: mimeType }), fileName)

  const res = await fetch(`${GRAPH_BASE}/${accountId}/adimages`, { method: 'POST', body: fd })
  const data = await res.json() as Record<string, unknown>
  if (!res.ok || data.error) {
    const err = data.error as Record<string, unknown> | undefined
    throw new Error(err?.message as string ?? 'Meta image upload failed')
  }
  const images = data.images as Record<string, Record<string, unknown>>
  const imageData = Object.values(images)[0]
  return imageData.hash as string
}

// ─── Ad Creative ──────────────────────────────────────────────────────────────

export async function metaCreateAdCreative(
  accessToken: string,
  accountId: string,
  input: MetaAdCreativeInput,
): Promise<string> {
  const linkData: Record<string, unknown> = {
    link: input.linkUrl,
    message: input.message,
    name: input.headline,
    call_to_action: { type: input.callToActionType ?? 'LEARN_MORE' },
  }
  if (input.imageHash) linkData.image_hash = input.imageHash
  if (input.description) linkData.description = input.description

  const objectStorySpec: Record<string, unknown> = {
    page_id: input.pageId,
    link_data: linkData,
  }

  if (input.videoId) {
    objectStorySpec.video_data = { video_id: input.videoId, title: input.headline, message: input.message }
    delete objectStorySpec.link_data
  }

  const data = await graphPost<{ id: string }>(`${accountId}/adcreatives`, {
    name: input.name,
    object_story_spec: objectStorySpec,
  }, accessToken)
  return data.id
}

// ─── Ad ───────────────────────────────────────────────────────────────────────

export async function metaCreateAd(
  accessToken: string,
  accountId: string,
  input: MetaAdInput,
): Promise<string> {
  const data = await graphPost<{ id: string }>(`${accountId}/ads`, {
    campaign_id: input.campaignId,
    adset_id: input.adSetId,
    creative: { creative_id: input.creativeId },
    name: input.name,
    status: input.status,
  }, accessToken)
  return data.id
}

// ─── Convenience: full Meta campaign publish ───────────────────────────────────

export interface MetaPublishInput {
  accountId: string
  campaign: MetaCampaignInput
  adSet: Omit<MetaAdSetInput, 'campaignId'>
  creative: Omit<MetaAdCreativeInput, never>
  adName: string
  status: 'ACTIVE' | 'PAUSED'
  imageBytes?: Buffer
  imageFileName?: string
  imageMimeType?: string
}

export interface MetaPublishResult {
  campaignId: string
  adSetId: string
  creativeId: string
  adId: string
}

export async function metaPublishCampaign(
  accessToken: string,
  input: MetaPublishInput,
): Promise<MetaPublishResult> {
  const campaignId = await metaCreateCampaign(accessToken, input.accountId, input.campaign)

  const adSetId = await metaCreateAdSet(accessToken, input.accountId, {
    ...input.adSet,
    campaignId,
  })

  let imageHash = input.creative.imageHash
  if (input.imageBytes && input.imageFileName && input.imageMimeType) {
    imageHash = await metaUploadImage(
      accessToken, input.accountId, input.imageBytes, input.imageFileName, input.imageMimeType,
    )
  }

  const creativeId = await metaCreateAdCreative(accessToken, input.accountId, {
    ...input.creative,
    imageHash,
  })

  const adId = await metaCreateAd(accessToken, input.accountId, {
    campaignId,
    adSetId,
    creativeId,
    name: input.adName,
    status: input.status,
  })

  return { campaignId, adSetId, creativeId, adId }
}
