import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { AdAccountsSection } from './ad-accounts-section'
import { CampaignsSection } from './campaigns-section'
import { AiPanel } from './ai-panel'
import { WhatsappReportSection } from './whatsapp-report-section'
import { LeadLinksSection } from './lead-links-section'
import { PixelConfigSection } from './pixel-config-section'
import { CopySection } from './copy-section'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { ArrowLeft, Mail } from 'lucide-react'
import { formatDate } from '@/lib/utils'

export const metadata: Metadata = { title: 'Cliente' }

export default async function ClientDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; clientId: string }>
  searchParams: Promise<{ meta_oauth?: string; google_oauth?: string; count?: string; reason?: string; }>

}) {
  const { id: workspaceId, clientId } = await params
  const sp = await searchParams
  const supabase = await createClient()
  const admin = createAdminClient()

  // Use admin client to bypass RLS — the workspace layout already validated membership.
  const { data: client, error: clientError } = await admin
    .from('clients')
    .select('id, name, email, status, platforms, auth_user_id, created_at, workspace_id')
    .eq('id', clientId)
    .eq('workspace_id', workspaceId)
    .single()

  if (clientError) console.error('[client-detail] query error:', clientError)
  if (!client) notFound()

  const { data: adAccounts } = await supabase
    .from('ad_accounts')
    .select('id, platform, external_account_id, account_name, status, last_synced_at, last_error, last_error_type, monthly_spend, account_currency, token_expires_at')
    .eq('client_id', clientId)
    .neq('status', 'disconnected')
    .order('platform')

  // Fetch campaigns + 30-day aggregated stats
  const accountIds = adAccounts?.map(a => a.id) ?? []
  const thirtyDaysAgo = new Date()
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
  const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().split('T')[0]

  const { data: campaigns } = accountIds.length > 0
    ? await supabase
        .from('campaigns')
        .select('id, ad_account_id, platform, external_id, name, status, daily_budget, lifetime_budget, start_date, end_date, last_synced_at')
        .in('ad_account_id', accountIds)
        .neq('status', 'deleted')
        .order('name')
    : { data: [] }

  const campaignIds = (campaigns ?? []).map(c => c.id)

  const { data: statsData } = campaignIds.length > 0
    ? await supabase
        .from('campaign_stats')
        .select('campaign_id, spend, impressions, clicks, conversions')
        .in('campaign_id', campaignIds)
        .gte('stat_date', thirtyDaysAgoStr)
    : { data: [] }

  // Aggregate stats per campaign
  const statsByCampaignId = (statsData ?? []).reduce<Record<string, { spend: number; impressions: number; clicks: number; conversions: number }>>((acc, s) => {
    if (!acc[s.campaign_id]) acc[s.campaign_id] = { spend: 0, impressions: 0, clicks: 0, conversions: 0 }
    acc[s.campaign_id].spend += s.spend ?? 0
    acc[s.campaign_id].impressions += s.impressions ?? 0
    acc[s.campaign_id].clicks += s.clicks ?? 0
    acc[s.campaign_id].conversions += s.conversions ?? 0
    return acc
  }, {})

  // Fetch WhatsApp + lead tracking data in parallel
  const [
    { data: whatsappConnections },
    { data: whatsappReportConfigs },
    { data: leadLinks },
    { data: pixelConfig },
  ] = await Promise.all([
    supabase
      .from('whatsapp_connections')
      .select('id, label, phone_number, display_name, status')
      .eq('workspace_id', workspaceId)
      .eq('status', 'connected')
      .order('created_at'),
    supabase
      .from('whatsapp_report_configs')
      .select('id, connection_id, recipient_phone, frequency, send_hour, send_day_of_week, send_day_of_month, enabled, last_sent_at')
      .eq('client_id', clientId)
      .order('created_at'),
    supabase
      .from('lead_tracking_links')
      .select('id, label, whatsapp_phone, whatsapp_message, utm_source, utm_medium, utm_campaign, utm_content, short_code, created_at')
      .eq('client_id', clientId)
      .order('created_at', { ascending: false }),
    supabase
      .from('pixel_configs')
      .select('id, pixel_id, test_event_code, enabled')
      .eq('client_id', clientId)
      .maybeSingle(),
  ])

  // Fetch AI analyses + copy data in parallel
  const [{ data: aiHistory }, { data: clientContext }, { data: copyHistory }] = await Promise.all([
    supabase
      .from('ai_analyses')
      .select('id, analysis, created_at, input_tokens, output_tokens')
      .eq('client_id', clientId)
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('client_contexts')
      .select('niche, product, target_audience, tone_of_voice, differentials')
      .eq('client_id', clientId)
      .maybeSingle(),
    supabase
      .from('copy_generations')
      .select('id, creative_type, objective, variations, created_at, input_tokens, output_tokens')
      .eq('client_id', clientId)
      .order('created_at', { ascending: false })
      .limit(20),
  ])

  // Build OAuth notification from searchParams
  const oauthNotice = buildOAuthNotice(sp)

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      {/* Back */}
      <Button variant="ghost" size="sm" asChild className="-ml-1">
        <Link href={`/workspace/${workspaceId}/clients`}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar para clientes
        </Link>
      </Button>

      {/* OAuth notice */}
      {oauthNotice && (
        <div className={`rounded-md px-4 py-3 text-sm ${oauthNotice.ok ? 'bg-success-50 text-success-700' : 'bg-danger-50 text-danger-700'}`}>
          {oauthNotice.message}
        </div>
      )}

      {/* Client header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-100 text-base font-bold text-zinc-600">
            {client.name.slice(0, 2).toUpperCase()}
          </span>
          <div>
            <h1 className="text-xl font-semibold text-zinc-900">{client.name}</h1>
            <p className="text-sm text-zinc-500 flex items-center gap-1.5 mt-0.5">
              <Mail className="h-3.5 w-3.5" />
              {client.email}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={client.status === 'active' ? 'active' : 'archived'} dot>
            {client.status === 'active' ? 'Ativo' : 'Arquivado'}
          </Badge>
          <span className="text-xs text-zinc-400">Desde {formatDate(client.created_at)}</span>
          <AiPanel
            clientId={clientId}
            workspaceId={workspaceId}
            clientName={client.name}
            initialHistory={aiHistory ?? []}
          />
        </div>
      </div>

      {/* Ad accounts section */}
      <AdAccountsSection
        client={client}
        adAccounts={adAccounts ?? []}
        workspaceId={workspaceId}
        openSelect={
          sp.meta_oauth === 'select' ? 'meta'
          : sp.google_oauth === 'select' ? 'google'
          : null
        }
      />

      {/* WhatsApp report section */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5">
        <WhatsappReportSection
          clientId={clientId}
          workspaceId={workspaceId}
          connections={whatsappConnections ?? []}
          reportConfigs={whatsappReportConfigs ?? []}
        />
      </div>

      {/* Lead tracking + Pixel Config */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-5">
        <PixelConfigSection
          clientId={clientId}
          workspaceId={workspaceId}
          pixelConfig={pixelConfig ?? null}
        />
        <div className="border-t border-zinc-100 pt-5">
          <LeadLinksSection
            clientId={clientId}
            workspaceId={workspaceId}
            links={leadLinks ?? []}
            adAccounts={adAccounts ?? []}
          />
        </div>
      </div>

      {/* Copy generator */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5">
        <CopySection
          clientId={clientId}
          workspaceId={workspaceId}
          initialContext={clientContext ?? null}
          initialHistory={copyHistory ?? []}
        />
      </div>

      {/* Campaigns section */}
      <CampaignsSection
        campaigns={campaigns ?? []}
        statsByCampaignId={statsByCampaignId}
        adAccounts={adAccounts ?? []}
      />
    </div>
  )
}

function buildOAuthNotice(sp: Record<string, string | undefined>): { ok: boolean; message: string } | null {
  // 'select' is handled by the AccountSelectModal — no banner needed
  if (sp.meta_oauth === 'select' || sp.google_oauth === 'select') return null

  if (sp.meta_oauth === 'success') {
    return { ok: true, message: `${sp.count ?? 'Conta(s)'} Meta Ads conectada(s) com sucesso.` }
  }
  if (sp.google_oauth === 'success') {
    return { ok: true, message: `${sp.count ?? 'Conta(s)'} Google Ads conectada(s) com sucesso.` }
  }
  if (sp.meta_oauth === 'denied' || sp.google_oauth === 'denied') {
    return { ok: false, message: 'Autorização cancelada. Tente novamente se necessário.' }
  }
  if (sp.meta_oauth === 'error') {
    return { ok: false, message: `Erro ao conectar Meta Ads: ${sp.reason ?? 'erro desconhecido'}.` }
  }
  if (sp.google_oauth === 'error') {
    return { ok: false, message: `Erro ao conectar Google Ads: ${sp.reason ?? 'erro desconhecido'}.` }
  }
  if (sp.meta_oauth === 'no_accounts' || sp.google_oauth === 'no_accounts') {
    return { ok: false, message: 'Nenhuma conta de anúncios encontrada nesta autorização.' }
  }
  return null
}
