import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { verifyState, encryptToken } from '@/lib/ads/crypto'
import { metaExchangeCode, metaGetAdAccounts, metaGetCurrentMonthSpend } from '@/lib/ads/meta'
import { classifyError } from '@/lib/ads/types'

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get('code')
  const stateParam = searchParams.get('state')
  const errorParam = searchParams.get('error')

  // User denied authorization
  if (errorParam || !code || !stateParam) {
    return NextResponse.redirect(new URL('/?meta_oauth=denied', origin))
  }

  // Verify state signature and extract payload
  const stateData = verifyState(stateParam, process.env.META_APP_SECRET!)
  if (!stateData) {
    return NextResponse.redirect(new URL('/?meta_oauth=invalid_state', origin))
  }

  const { clientId, workspaceId, returnTo } = stateData
  const redirectBase = returnTo.startsWith('/') ? `${origin}${returnTo}` : returnTo

  // Validate session still valid
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(new URL('/login', origin))

  try {
    // Exchange code for tokens
    const tokens = await metaExchangeCode(code)

    // Fetch all ad accounts the user manages
    const accounts = await metaGetAdAccounts(tokens.accessToken)

    if (accounts.length === 0) {
      return NextResponse.redirect(`${redirectBase}?meta_oauth=no_accounts`)
    }

    const admin = createAdminClient()

    // Upsert all accounts (one upsert per account)
    for (const account of accounts) {
      const monthlySpend = await metaGetCurrentMonthSpend(tokens.accessToken, account.externalId)

      await admin.from('ad_accounts').upsert({
        client_id: clientId,
        workspace_id: workspaceId,
        platform: 'meta',
        external_account_id: account.externalId,
        account_name: account.name,
        status: account.status,
        access_token_enc: encryptToken(tokens.accessToken),
        // Meta does not provide a refresh token; long-lived token expires in ~60 days
        refresh_token_enc: null,
        token_scope: tokens.scope ?? null,
        token_expires_at: tokens.expiresAt?.toISOString() ?? null,
        account_currency: account.currency ?? null,
        account_timezone: account.timezone ?? null,
        monthly_spend: monthlySpend,
        last_synced_at: new Date().toISOString(),
        last_error: null,
        last_error_type: null,
      }, { onConflict: 'workspace_id,platform,external_account_id' })
    }

    return NextResponse.redirect(`${redirectBase}?meta_oauth=success&count=${accounts.length}`)
  } catch (err) {
    const classified = classifyError(err)
    console.error('[meta/callback]', classified)
    return NextResponse.redirect(`${redirectBase}?meta_oauth=error&reason=${encodeURIComponent(classified.type)}`)
  }
}
