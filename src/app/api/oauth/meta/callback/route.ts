import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { verifyState } from '@/lib/ads/crypto'
import { metaExchangeCode } from '@/lib/ads/meta'
import { classifyError } from '@/lib/ads/types'
import {
  META_PENDING_COOKIE,
  PENDING_COOKIE_OPTS,
  encodePending,
} from '@/lib/ads/oauth-pending'

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams, origin } = request.nextUrl
  const code        = searchParams.get('code')
  const stateParam  = searchParams.get('state')
  const errorParam  = searchParams.get('error')

  if (errorParam || !code || !stateParam) {
    return NextResponse.redirect(new URL('/?meta_oauth=denied', origin))
  }

  const stateData = verifyState(stateParam, process.env.META_APP_SECRET!)
  if (!stateData) {
    return NextResponse.redirect(new URL('/?meta_oauth=invalid_state', origin))
  }

  const { clientId, workspaceId, returnTo } = stateData
  const redirectBase = returnTo.startsWith('/') ? `${origin}${returnTo}` : returnTo

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(new URL('/login', origin))

  try {
    const tokens = await metaExchangeCode(code)

    const cookieValue = encodePending(clientId, workspaceId, tokens)

    const res = NextResponse.redirect(`${redirectBase}?meta_oauth=select`)
    res.cookies.set(META_PENDING_COOKIE, cookieValue, PENDING_COOKIE_OPTS)
    return res
  } catch (err) {
    const classified = classifyError(err)
    console.error('[meta/callback]', classified)
    return NextResponse.redirect(
      `${redirectBase}?meta_oauth=error&reason=${encodeURIComponent(classified.type)}`,
    )
  }
}
