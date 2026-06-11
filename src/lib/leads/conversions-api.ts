// Meta Conversions API — server-side Lead event sending.
// Docs: https://developers.facebook.com/docs/marketing-api/conversions-api

const GRAPH_API_VERSION = 'v21.0'

export interface ConversionsEventData {
  pixelId: string
  accessToken: string
  testEventCode?: string | null
  eventId: string       // dedup key — use lead_event.id
  eventTime: number     // unix seconds
  clientIpAddress?: string | null
  clientUserAgent?: string | null
  ctwaClid?: string | null
  fbclid?: string | null
  sourceUrl?: string    // tracking link full URL
  actionSource: 'website' | 'system_generated' | 'business_messaging'
}

export interface ConversionsResult {
  eventsReceived?: number
  messagesReceived?: string[]
  error?: string
}

export async function sendLeadConversionEvent(data: ConversionsEventData): Promise<ConversionsResult> {
  const {
    pixelId, accessToken, testEventCode,
    eventId, eventTime, clientIpAddress, clientUserAgent,
    ctwaClid, fbclid, sourceUrl, actionSource,
  } = data

  // Build fbc from ctwa_clid or fbclid
  // Format: fb.1.{timestamp_ms}.{click_id}
  let fbc: string | undefined
  if (ctwaClid) {
    fbc = `fb.1.${Date.now()}.${ctwaClid}`
  } else if (fbclid) {
    fbc = `fb.1.${Date.now()}.${fbclid}`
  }

  const userData: Record<string, string | undefined> = {}
  if (clientIpAddress) userData.client_ip_address = clientIpAddress
  if (clientUserAgent) userData.client_user_agent = clientUserAgent
  if (fbc) userData.fbc = fbc

  const event: Record<string, unknown> = {
    event_name: 'Lead',
    event_time: eventTime,
    event_id: eventId,
    action_source: actionSource,
    user_data: userData,
  }

  if (sourceUrl) event.event_source_url = sourceUrl

  const body: Record<string, unknown> = {
    data: [event],
    access_token: accessToken,
  }
  if (testEventCode) body.test_event_code = testEventCode

  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/${pixelId}/events`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    )

    const json = await res.json() as { events_received?: number; messages?: string[]; error?: { message: string } }

    if (!res.ok || json.error) {
      return { error: json.error?.message ?? `HTTP ${res.status}` }
    }

    return { eventsReceived: json.events_received, messagesReceived: json.messages }
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) }
  }
}
