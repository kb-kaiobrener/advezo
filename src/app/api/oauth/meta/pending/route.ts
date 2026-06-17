import { NextResponse, type NextRequest } from 'next/server'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { metaGetAdAccounts } from '@/lib/ads/meta'
import { META_PENDING_COOKIE, decodePending, decryptPending } from '@/lib/ads/oauth-pending'

export async function GET(_request: NextRequest): Promise<NextResponse> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const cookieStore = await cookies()
  const raw = cookieStore.get(META_PENDING_COOKIE)?.value
  if (!raw) return NextResponse.json({ error: 'No pending OAuth session' }, { status: 404 })

  const pending = decodePending(raw)
  if (!pending) return NextResponse.json({ error: 'Invalid session' }, { status: 400 })

  try {
    const { accessToken } = decryptPending(pending)
    const accounts = await metaGetAdAccounts(accessToken)
    return NextResponse.json({
      clientId:    pending.clientId,
      workspaceId: pending.workspaceId,
      accounts,
    })
  } catch (err) {
    console.error('[meta/pending]', err)
    return NextResponse.json({ error: 'Failed to fetch accounts' }, { status: 502 })
  }
}
