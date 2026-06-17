import { NextResponse, type NextRequest } from 'next/server'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { encryptToken } from '@/lib/ads/crypto'
import { GOOGLE_PENDING_COOKIE, decodePending, decryptPending } from '@/lib/ads/oauth-pending'
import type { AdAccountInfo } from '@/lib/ads/types'

export async function POST(request: NextRequest): Promise<NextResponse> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const cookieStore = await cookies()
  const raw = cookieStore.get(GOOGLE_PENDING_COOKIE)?.value
  if (!raw) return NextResponse.json({ error: 'No pending OAuth session' }, { status: 404 })

  const pending = decodePending(raw)
  if (!pending) return NextResponse.json({ error: 'Invalid session' }, { status: 400 })

  let selected: AdAccountInfo[]
  try {
    const body = await request.json() as { selected: AdAccountInfo[] }
    selected = body.selected ?? []
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
  }

  if (selected.length === 0) {
    return NextResponse.json({ error: 'No accounts selected' }, { status: 400 })
  }

  const { accessToken, refreshToken, expiresAt, scope } = decryptPending(pending)
  const accessToken_enc  = encryptToken(accessToken)
  const refreshToken_enc = refreshToken ? encryptToken(refreshToken) : null
  const admin = createAdminClient()

  for (const account of selected) {
    await admin.from('ad_accounts').upsert({
      client_id:           pending.clientId,
      workspace_id:        pending.workspaceId,
      platform:            'google',
      external_account_id: account.externalId,
      account_name:        account.name,
      status:              account.status,
      access_token_enc:    accessToken_enc,
      refresh_token_enc:   refreshToken_enc,
      token_scope:         scope ?? null,
      token_expires_at:    expiresAt?.toISOString() ?? null,
      account_currency:    account.currency ?? null,
      account_timezone:    account.timezone ?? null,
      login_customer_id:   account.loginCustomerId ?? null,
      monthly_spend:       null, // populated by sync job
      last_synced_at:      new Date().toISOString(),
      last_error:          null,
      last_error_type:     null,
    }, { onConflict: 'workspace_id,platform,external_account_id' })
  }

  cookieStore.delete(GOOGLE_PENDING_COOKIE)

  return NextResponse.json({ success: true, count: selected.length })
}
