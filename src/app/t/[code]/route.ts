// Public tracking redirect — no auth required.
// Captures UTM/ctwa_clid params, creates a lead_event, then redirects to WhatsApp.

import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendLeadConversionEvent } from '@/lib/leads/conversions-api'
import { decryptToken } from '@/lib/ads/crypto'
import { randomUUID } from 'node:crypto'

function detectSource(params: URLSearchParams): 'meta' | 'google' | 'other' {
  if (params.get('ctwa_clid') || params.get('fbclid') || params.get('utm_source')?.toLowerCase().includes('facebook') || params.get('utm_source')?.toLowerCase().includes('meta')) {
    return 'meta'
  }
  if (params.get('gclid') || params.get('utm_source')?.toLowerCase().includes('google')) {
    return 'google'
  }
  return 'other'
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params
  const sp = req.nextUrl.searchParams

  const admin = createAdminClient()
  const { data: link } = await admin
    .from('lead_tracking_links')
    .select('id, workspace_id, client_id, whatsapp_phone, whatsapp_message, utm_source, utm_medium, utm_campaign, utm_content')
    .eq('short_code', code)
    .single()

  if (!link) {
    return new NextResponse('Link não encontrado', { status: 404 })
  }

  // Collect tracking params (URL overrides link defaults)
  const ctwaClid = sp.get('ctwa_clid')
  const fbclid = sp.get('fbclid')
  const gclid = sp.get('gclid')
  const utmSource = sp.get('utm_source') ?? link.utm_source
  const utmMedium = sp.get('utm_medium') ?? link.utm_medium
  const utmCampaign = sp.get('utm_campaign') ?? link.utm_campaign
  const utmContent = sp.get('utm_content') ?? link.utm_content
  const utmTerm = sp.get('utm_term')
  const source = detectSource(sp)

  const ipAddress = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null
  const userAgent = req.headers.get('user-agent') ?? null
  const eventId = randomUUID()

  // Insert lead event (fire-and-forget if we can't wait, but we need the ID for CAPI)
  const { data: event } = await admin
    .from('lead_events')
    .insert({
      link_id: link.id,
      workspace_id: link.workspace_id,
      client_id: link.client_id,
      source,
      utm_source: utmSource,
      utm_medium: utmMedium,
      utm_campaign: utmCampaign,
      utm_content: utmContent,
      utm_term: utmTerm,
      ctwa_clid: ctwaClid,
      fbclid,
      gclid,
      ip_address: ipAddress,
      user_agent: userAgent,
    })
    .select('id')
    .single()

  // Fire Meta Conversions API if pixel config exists and we have a click signal
  if (event && (ctwaClid || fbclid || source === 'meta')) {
    const { data: pixelConfig } = await admin
      .from('pixel_configs')
      .select('pixel_id, access_token_enc, test_event_code, enabled')
      .eq('client_id', link.client_id)
      .eq('enabled', true)
      .single()

    if (pixelConfig) {
      try {
        const accessToken = decryptToken(pixelConfig.access_token_enc)
        const actionSource = ctwaClid ? 'business_messaging' : 'website'
        const sourceUrl = req.nextUrl.toString()

        const result = await sendLeadConversionEvent({
          pixelId: pixelConfig.pixel_id,
          accessToken,
          testEventCode: pixelConfig.test_event_code,
          eventId,
          eventTime: Math.floor(Date.now() / 1000),
          clientIpAddress: ipAddress,
          clientUserAgent: userAgent,
          ctwaClid,
          fbclid,
          sourceUrl,
          actionSource,
        })

        if (!result.error) {
          await admin
            .from('lead_events')
            .update({ conversions_api_event_id: eventId, conversions_api_sent_at: new Date().toISOString() })
            .eq('id', event.id)
        }
      } catch {
        // Non-fatal — lead is captured, CAPI is best-effort
      }
    }
  }

  // Build WhatsApp deep-link
  const phone = link.whatsapp_phone.replace(/\D/g, '')
  const message = link.whatsapp_message ? encodeURIComponent(link.whatsapp_message) : ''
  const waUrl = `https://wa.me/${phone}${message ? `?text=${message}` : ''}`

  return NextResponse.redirect(waUrl, { status: 302 })
}
