import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { verifyState } from '@/lib/ads/crypto'
import { googleExchangeCode } from '@/lib/ads/google'
import { classifyError } from '@/lib/ads/types'
import {
  GOOGLE_PENDING_COOKIE,
  PENDING_COOKIE_OPTS,
  encodePending,
} from '@/lib/ads/oauth-pending'

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams, origin } = request.nextUrl
  const code        = searchParams.get('code')
  const stateParam  = searchParams.get('state')
  const errorParam  = searchParams.get('error')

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

    const cookieValue = encodePending(clientId, workspaceId, tokens)

    const res = NextResponse.redirect(`${redirectBase}?google_oauth=select`)
    res.cookies.set(GOOGLE_PENDING_COOKIE, cookieValue, PENDING_COOKIE_OPTS)
    return res
  } catch (err) {
    const classified = classifyError(err)
    console.error('[google/callback]', classified)
    return NextResponse.redirect(
      `${redirectBase}?google_oauth=error&reason=${encodeURIComponent(classified.type)}`,
    )
  }
}
