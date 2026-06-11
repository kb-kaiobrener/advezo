import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { verifyState, encryptToken } from '@/lib/ads/crypto'
import {
  googleExchangeCode,
  googleListAccessibleCustomers,
  googleGetCustomerInfo,
  googleGetCurrentMonthSpend,
} from '@/lib/ads/google'
import { classifyError } from '@/lib/ads/types'

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get('code')
  const stateParam = searchParams.get('state')
  const errorParam = searchParams.get('error')

  if (errorParam || !code || !stateParam) {
    return NextResponse.redirect(new URL('/?google_oauth=denied', origin))
  }

  const stateData = verifyState(stateParam, process.env.GOOGLE_ADS_CLIENT_SECRET!)
  if (!stateData) {
    return NextResponse.redirect(new URL('/?google_oauth=invalid_state', origin))
  }

  const { clientId, workspaceId, returnTo } = stateData
  const redirectBase = returnTo.startsWith('/') ? `${origin}${returnTo}` : returnTo

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(new URL('/login', origin))

  try {
    const tokens = await googleExchangeCode(code)

    const customerIds = await googleListAccessibleCustomers(tokens.accessToken)

    if (customerIds.length === 0) {
      return NextResponse.redirect(`${redirectBase}?google_oauth=no_accounts`)
    }

    const admin = createAdminClient()
    let connected = 0

    for (const customerId of customerIds.slice(0, 10)) {
      try {
        const info = await googleGetCustomerInfo(tokens.accessToken, customerId)
        const monthlySpend = await googleGetCurrentMonthSpend(tokens.accessToken, customerId)

        await admin.from('ad_accounts').upsert({
          client_id: clientId,
          workspace_id: workspaceId,
          platform: 'google',
          external_account_id: customerId,
          account_name: info.name,
          status: info.status,
          access_token_enc: encryptToken(tokens.accessToken),
          refresh_token_enc: tokens.refreshToken ? encryptToken(tokens.refreshToken) : null,
          token_scope: tokens.scope ?? null,
          token_expires_at: tokens.expiresAt?.toISOString() ?? null,
          account_currency: info.currency ?? null,
          account_timezone: info.timezone ?? null,
          monthly_spend: monthlySpend,
          last_synced_at: new Date().toISOString(),
          last_error: null,
          last_error_type: null,
        }, { onConflict: 'workspace_id,platform,external_account_id' })
        connected++
      } catch (e) {
        // Non-fatal — skip this customer and continue
        console.error(`[google/callback] skipping customer ${customerId}:`, e)
      }
    }

    if (connected === 0) {
      return NextResponse.redirect(`${redirectBase}?google_oauth=no_accounts`)
    }

    return NextResponse.redirect(`${redirectBase}?google_oauth=success&count=${connected}`)
  } catch (err) {
    const classified = classifyError(err)
    console.error('[google/callback]', classified)
    return NextResponse.redirect(`${redirectBase}?google_oauth=error&reason=${encodeURIComponent(classified.type)}`)
  }
}
