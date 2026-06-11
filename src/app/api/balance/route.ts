import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { decryptToken, encryptToken } from '@/lib/ads/crypto'
import { googleRefreshAccessToken } from '@/lib/ads/google'
import { fetchMetaAccountBalance, computeGoogleBalance, type BalanceResult } from '@/lib/ads/balance'

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json() as { accountIds?: string[]; workspaceId?: string }
  const { accountIds, workspaceId } = body

  if (!accountIds?.length || !workspaceId) {
    return Response.json({ error: 'Bad request' }, { status: 400 })
  }

  const admin = createAdminClient()

  const { data: accounts } = await admin
    .from('ad_accounts')
    .select('id, platform, external_account_id, access_token_enc, refresh_token_enc, token_expires_at, monthly_budget, monthly_spend, account_currency')
    .in('id', accountIds)
    .eq('workspace_id', workspaceId)

  if (!accounts?.length) {
    return Response.json({ balances: {} })
  }

  const results = await Promise.allSettled(
    accounts.map(async account => {
      if (!account.access_token_enc) {
        const result: BalanceResult = {
          grossBalance: 0, netBalance: 0, currency: account.account_currency ?? 'BRL',
          hasPendingInvoice: false, platform: account.platform as 'meta' | 'google',
          error: 'Conta sem token de acesso. Reconecte a conta.',
        }
        return { id: account.id, result }
      }

      let accessToken = decryptToken(account.access_token_enc)

      // Refresh Google token proactively
      if (account.platform === 'google' && account.refresh_token_enc) {
        const needsRefresh = !account.token_expires_at ||
          new Date(account.token_expires_at) < new Date(Date.now() + 5 * 60 * 1000)

        if (needsRefresh) {
          try {
            const refreshToken = decryptToken(account.refresh_token_enc)
            const newTokens = await googleRefreshAccessToken(refreshToken)
            accessToken = newTokens.accessToken
            await admin.from('ad_accounts').update({
              access_token_enc: encryptToken(accessToken),
              token_expires_at: newTokens.expiresAt?.toISOString() ?? null,
            }).eq('id', account.id)
          } catch {
            // continue with existing token
          }
        }
      }

      if (account.platform === 'meta') {
        const data = await fetchMetaAccountBalance(accessToken, account.external_account_id)
        const result: BalanceResult = { ...data, platform: 'meta' }
        return { id: account.id, result }
      }

      // Google: compute from synced DB data (no API call needed)
      const data = computeGoogleBalance(account)
      const result: BalanceResult = { ...data, platform: 'google' }
      return { id: account.id, result }
    }),
  )

  const balances: Record<string, BalanceResult> = {}

  for (let i = 0; i < results.length; i++) {
    const settled = results[i]
    const account = accounts[i]

    if (settled.status === 'fulfilled') {
      balances[settled.value.id] = settled.value.result
    } else {
      const message = settled.reason instanceof Error ? settled.reason.message : String(settled.reason)
      console.error('[balance]', account.platform, account.external_account_id, message)
      balances[account.id] = {
        grossBalance: 0, netBalance: 0, currency: account.account_currency ?? 'BRL',
        hasPendingInvoice: false, platform: account.platform as 'meta' | 'google',
        error: message,
      }
    }
  }

  return Response.json({ balances })
}
