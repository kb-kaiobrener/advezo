import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { decryptToken, encryptToken } from '@/lib/ads/crypto'
import { googleRefreshAccessToken } from '@/lib/ads/google'
import { metaFetchWeeklyInsights, googleFetchWeeklyInsights } from '@/lib/ads/insights'

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json() as { adAccountId?: string; workspaceId?: string }
  const { adAccountId, workspaceId } = body
  if (!adAccountId || !workspaceId) {
    return Response.json({ error: 'Bad request' }, { status: 400 })
  }

  const admin = createAdminClient()

  const { data: account } = await admin
    .from('ad_accounts')
    .select('id, platform, external_account_id, access_token_enc, refresh_token_enc, token_expires_at')
    .eq('id', adAccountId)
    .eq('workspace_id', workspaceId)
    .single()

  if (!account) return Response.json({ error: 'Conta não encontrada' }, { status: 404 })
  if (!account.access_token_enc) {
    return Response.json({ error: 'Conta sem token de acesso. Reconecte a conta.' }, { status: 400 })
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
        // Keep existing token — the API call will fail with a clear error if truly expired
      }
    }
  }

  try {
    const weeks = account.platform === 'meta'
      ? await metaFetchWeeklyInsights(accessToken, account.external_account_id)
      : await googleFetchWeeklyInsights(accessToken, account.external_account_id)

    return Response.json({ weeks })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[insights/weekly]', account.platform, message)
    return Response.json({ error: message }, { status: 500 })
  }
}
