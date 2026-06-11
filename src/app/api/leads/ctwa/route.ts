// Webhook called by the standalone WhatsApp service when a CTWA message is detected.
// Auth: x-api-key header (same key as WHATSAPP_SERVICE_API_KEY).

import type { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendLeadConversionEvent } from '@/lib/leads/conversions-api'
import { decryptToken } from '@/lib/ads/crypto'
import { randomUUID } from 'node:crypto'

interface CtwaPayload {
  connectionId: string
  workspaceId: string
  clientId?: string | null
  ctwaClid: string
  senderPhone?: string | null
  sourceUrl?: string | null
  sourceId?: string | null  // Meta ad ID
}

export async function POST(req: NextRequest) {
  const apiKey = req.headers.get('x-api-key')
  const expected = process.env.WHATSAPP_SERVICE_API_KEY
  if (!expected || apiKey !== expected) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json() as CtwaPayload
  const { connectionId, workspaceId, clientId, ctwaClid, senderPhone, sourceUrl } = body

  if (!connectionId || !workspaceId || !ctwaClid) {
    return Response.json({ error: 'connectionId, workspaceId and ctwaClid required' }, { status: 400 })
  }

  const admin = createAdminClient()
  const eventId = randomUUID()

  // Insert lead event
  const { data: event } = await admin
    .from('lead_events')
    .insert({
      workspace_id: workspaceId,
      client_id: clientId ?? null,
      source: 'meta',
      ctwa_clid: ctwaClid,
      utm_source: 'whatsapp',
      utm_medium: 'ctwa',
      ip_address: senderPhone ? `wa:${senderPhone}` : null,
    })
    .select('id')
    .single()

  // Fire Conversions API if client has a pixel config
  if (event && clientId) {
    const { data: pixelConfig } = await admin
      .from('pixel_configs')
      .select('pixel_id, access_token_enc, test_event_code, enabled')
      .eq('client_id', clientId)
      .eq('enabled', true)
      .single()

    if (pixelConfig) {
      try {
        const accessToken = decryptToken(pixelConfig.access_token_enc)

        const result = await sendLeadConversionEvent({
          pixelId: pixelConfig.pixel_id,
          accessToken,
          testEventCode: pixelConfig.test_event_code,
          eventId,
          eventTime: Math.floor(Date.now() / 1000),
          ctwaClid,
          sourceUrl: sourceUrl ?? undefined,
          actionSource: 'business_messaging',
        })

        if (!result.error) {
          await admin
            .from('lead_events')
            .update({ conversions_api_event_id: eventId, conversions_api_sent_at: new Date().toISOString() })
            .eq('id', event.id)
        } else {
          console.error('[ctwa] conversions api error', result.error)
        }
      } catch (err) {
        console.error('[ctwa] pixel config decrypt error', err)
      }
    }
  }

  return Response.json({ ok: true, eventId: event?.id })
}
