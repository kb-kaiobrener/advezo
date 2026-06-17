import { NextResponse, type NextRequest } from 'next/server'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { googleListAccessibleCustomers, googleGetCustomerInfo, googleListMCCChildAccounts } from '@/lib/ads/google'
import { GOOGLE_PENDING_COOKIE, decodePending, decryptPending } from '@/lib/ads/oauth-pending'
import type { AdAccountInfo } from '@/lib/ads/types'

export async function GET(_request: NextRequest): Promise<NextResponse> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const cookieStore = await cookies()
  const raw = cookieStore.get(GOOGLE_PENDING_COOKIE)?.value
  if (!raw) return NextResponse.json({ error: 'No pending OAuth session' }, { status: 404 })

  const pending = decodePending(raw)
  if (!pending) return NextResponse.json({ error: 'Invalid session' }, { status: 400 })

  try {
    const { accessToken } = decryptPending(pending)

    const customerIds = await googleListAccessibleCustomers(accessToken)
    if (customerIds.length === 0) {
      return NextResponse.json({ clientId: pending.clientId, workspaceId: pending.workspaceId, accounts: [] })
    }

    // Fetch info for each accessible customer (up to 50).
    // Some child accounts may fail here if they require login-customer-id — that's fine,
    // they will be captured in the MCC expansion below.
    const infoResults = await Promise.allSettled(
      customerIds.slice(0, 50).map((id) => googleGetCustomerInfo(accessToken, id)),
    )

    const directAccounts: AdAccountInfo[] = []
    const mccIds: string[] = []

    for (const r of infoResults) {
      if (r.status !== 'fulfilled') continue
      const { manager, ...account } = r.value
      if (manager) {
        mccIds.push(account.externalId)
      } else {
        directAccounts.push(account)
      }
    }

    // Expand each MCC into its child accounts (requires login-customer-id = mcc_id)
    const mccExpansions = await Promise.allSettled(
      mccIds.map((mccId) => googleListMCCChildAccounts(accessToken, mccId)),
    )

    const directIds = new Set(directAccounts.map((a) => a.externalId))
    const mccChildren: AdAccountInfo[] = []

    for (let i = 0; i < mccIds.length; i++) {
      const r = mccExpansions[i]
      if (r.status !== 'fulfilled') {
        console.warn('[google/pending] MCC expansion failed for', mccIds[i], (r as PromiseRejectedResult).reason)
        continue
      }
      for (const child of r.value) {
        // Skip if already available as a direct account (no loginCustomerId needed)
        if (directIds.has(child.externalId)) continue
        mccChildren.push({ ...child, loginCustomerId: mccIds[i] })
      }
    }

    const accounts = [...directAccounts, ...mccChildren]

    return NextResponse.json({
      clientId:    pending.clientId,
      workspaceId: pending.workspaceId,
      accounts,
    })
  } catch (err) {
    console.error('[google/pending]', err)
    return NextResponse.json({ error: 'Failed to fetch accounts' }, { status: 502 })
  }
}
