import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { buildAnalysisPrompt, ANALYSIS_SYSTEM_PROMPT } from '@/lib/ai/analyze'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })

  const body = await req.json() as { clientId?: string; workspaceId?: string }
  const { clientId, workspaceId } = body
  if (!clientId || !workspaceId) return new Response('Bad Request', { status: 400 })

  const admin = createAdminClient()

  const { data: client } = await admin
    .from('clients')
    .select('id, name')
    .eq('id', clientId)
    .eq('workspace_id', workspaceId)
    .single()

  if (!client) return new Response('Not Found', { status: 404 })

  // Fetch ad accounts + campaigns + 30-day stats
  const { data: adAccounts } = await admin
    .from('ad_accounts')
    .select('id, platform, account_name, external_account_id')
    .eq('client_id', clientId)
    .neq('status', 'disconnected')

  const accountIds = (adAccounts ?? []).map(a => a.id)

  const { data: campaigns } = accountIds.length > 0
    ? await admin
        .from('campaigns')
        .select('id, ad_account_id, platform, name, status, daily_budget, lifetime_budget')
        .in('ad_account_id', accountIds)
        .neq('status', 'deleted')
        .order('name')
    : { data: [] }

  const campaignIds = (campaigns ?? []).map(c => c.id)
  const thirtyDaysAgo = new Date()
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
  const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().split('T')[0]

  const { data: statsData } = campaignIds.length > 0
    ? await admin
        .from('campaign_stats')
        .select('campaign_id, spend, impressions, clicks, conversions')
        .in('campaign_id', campaignIds)
        .gte('stat_date', thirtyDaysAgoStr)
    : { data: [] }

  const statsByCampaignId = (statsData ?? []).reduce<Record<string, { spend: number; impressions: number; clicks: number; conversions: number }>>(
    (acc, s) => {
      if (!acc[s.campaign_id]) acc[s.campaign_id] = { spend: 0, impressions: 0, clicks: 0, conversions: 0 }
      acc[s.campaign_id].spend += s.spend ?? 0
      acc[s.campaign_id].impressions += s.impressions ?? 0
      acc[s.campaign_id].clicks += s.clicks ?? 0
      acc[s.campaign_id].conversions += s.conversions ?? 0
      return acc
    },
    {},
  )

  const prompt = buildAnalysisPrompt({
    clientName: client.name,
    adAccounts: adAccounts ?? [],
    campaigns: campaigns ?? [],
    statsByCampaignId,
  })

  // Stream Anthropic response to client; save to DB after stream ends
  let fullAnalysis = ''
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
  const writer = writable.getWriter()
  const encoder = new TextEncoder()

  ;(async () => {
    try {
      const stream = anthropic.messages.stream({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1500,
        system: ANALYSIS_SYSTEM_PROMPT,
        messages: [{ role: 'user', content: prompt }],
      })

      for await (const event of stream) {
        if (
          event.type === 'content_block_delta' &&
          event.delta.type === 'text_delta'
        ) {
          fullAnalysis += event.delta.text
          await writer.write(encoder.encode(event.delta.text))
        }
      }

      const finalMsg = await stream.finalMessage()

      await admin.from('ai_analyses').insert({
        client_id: clientId,
        workspace_id: workspaceId,
        analysis: fullAnalysis,
        model: 'claude-haiku-4-5-20251001',
        input_tokens: finalMsg.usage.input_tokens,
        output_tokens: finalMsg.usage.output_tokens,
        created_by: user.id,
      })
    } catch (err) {
      console.error('[ai/analyze] stream error:', err)
      if (fullAnalysis === '') {
        await writer.write(encoder.encode('Erro ao gerar análise. Tente novamente.'))
      }
    } finally {
      try { await writer.close() } catch {}
    }
  })()

  return new Response(readable, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
