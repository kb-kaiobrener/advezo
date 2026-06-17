import cron from 'node-cron'
import { supabase } from './db'
import { sendMessage } from './sessions'


function formatBRL(n: number, currency = 'BRL'): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency', currency, maximumFractionDigits: 2,
  }).format(n)
}

export function getReportPeriod(frequency: string): { startDate: string; endDate: string; label: string } {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let start: Date

  switch (frequency) {
    case 'daily': {
      start = new Date(today)
      start.setDate(start.getDate() - 1)
      return {
        startDate: start.toISOString().split('T')[0],
        endDate: start.toISOString().split('T')[0],
        label: `📅 ${start.toLocaleDateString('pt-BR')}`,
      }
    }
    case 'weekly': {
      start = new Date(today)
      start.setDate(start.getDate() - 7)
      const weekEnd = new Date(today)
      weekEnd.setDate(weekEnd.getDate() - 1)
      return {
        startDate: start.toISOString().split('T')[0],
        endDate: weekEnd.toISOString().split('T')[0],
        label: `📅 ${start.toLocaleDateString('pt-BR')} a ${weekEnd.toLocaleDateString('pt-BR')}`,
      }
    }
    case 'biweekly': {
      start = new Date(today)
      start.setDate(start.getDate() - 15)
      const biEnd = new Date(today)
      biEnd.setDate(biEnd.getDate() - 1)
      return {
        startDate: start.toISOString().split('T')[0],
        endDate: biEnd.toISOString().split('T')[0],
        label: `📅 ${start.toLocaleDateString('pt-BR')} a ${biEnd.toLocaleDateString('pt-BR')}`,
      }
    }
    case 'monthly':
    default: {
      start = new Date(now.getFullYear(), now.getMonth(), 1)
      const monEnd = new Date(today)
      monEnd.setDate(monEnd.getDate() - 1)
      return {
        startDate: start.toISOString().split('T')[0],
        endDate: monEnd.toISOString().split('T')[0],
        label: `📅 01/${(now.getMonth() + 1).toString().padStart(2, '0')} a ${monEnd.toLocaleDateString('pt-BR')}`,
      }
    }
  }
}

interface ReportMetrics {
  impressions: number
  clicks: number
  conversions: number
  spend: number
  actionBreakdown?: Record<string, number>
  actionValueBreakdown?: Record<string, number>
  objectives?: string[]
}

type PlatformData = {
  actions?: Array<{ action_type: string; value: string }>
  action_values?: Array<{ action_type: string; value: string }>
} | null

export async function fetchMetricsForPeriod(
  clientId: string,
  startDate: string,
  endDate: string,
): Promise<ReportMetrics & {
  actionBreakdown: Record<string, number>
  actionValueBreakdown: Record<string, number>
  objectives: string[]
}> {
  const empty = { impressions: 0, clicks: 0, conversions: 0, spend: 0, actionBreakdown: {}, actionValueBreakdown: {}, objectives: [] }

  const { data: campaigns } = await supabase
    .from('campaigns')
    .select('id, objective, ad_accounts!inner(client_id)')
    .eq('ad_accounts.client_id', clientId)

  const ids = (campaigns ?? []).map((c) => c.id as string)
  if (ids.length === 0) return empty

  const objectives = [...new Set(
    (campaigns ?? []).map((c) => (c as any).objective as string | null).filter(Boolean) as string[]
  )]

  const { data } = await supabase
    .from('campaign_stats')
    .select('impressions, clicks, conversions, spend, platform_data')
    .in('campaign_id', ids)
    .gte('stat_date', startDate)
    .lte('stat_date', endDate)

  const totals = { impressions: 0, clicks: 0, conversions: 0, spend: 0 }
  const actionBreakdown: Record<string, number> = {}
  const actionValueBreakdown: Record<string, number> = {}

  for (const row of data ?? []) {
    totals.impressions += Number(row.impressions ?? 0)
    totals.clicks += Number(row.clicks ?? 0)
    totals.conversions += Number(row.conversions ?? 0)
    totals.spend += Number(row.spend ?? 0)

    const pd = row.platform_data as PlatformData
    for (const a of pd?.actions ?? []) {
      actionBreakdown[a.action_type] = (actionBreakdown[a.action_type] ?? 0) + parseInt(a.value ?? '0', 10)
    }
    for (const av of pd?.action_values ?? []) {
      actionValueBreakdown[av.action_type] = (actionValueBreakdown[av.action_type] ?? 0) + parseFloat(av.value ?? '0')
    }
  }

  return { ...totals, actionBreakdown, actionValueBreakdown, objectives }
}

export async function fetchAccountMetrics(
  adAccountId: string,
  startDate: string,
  endDate: string,
): Promise<{
  impressions: number
  clicks: number
  conversions: number
  spend: number
  actionBreakdown: Record<string, number>
  actionValueBreakdown: Record<string, number>
  objectives: string[]
}> {
  const empty = { impressions: 0, clicks: 0, conversions: 0, spend: 0, actionBreakdown: {}, actionValueBreakdown: {}, objectives: [] }

  const { data: campaigns } = await supabase
    .from('campaigns')
    .select('id, objective')
    .eq('ad_account_id', adAccountId)

  const ids = (campaigns ?? []).map((c) => c.id as string)
  if (ids.length === 0) return empty

  const objectives = [...new Set(
    (campaigns ?? []).map((c) => c.objective as string | null).filter(Boolean) as string[]
  )]

  const { data } = await supabase
    .from('campaign_stats')
    .select('impressions, clicks, conversions, spend, platform_data')
    .in('campaign_id', ids)
    .gte('stat_date', startDate)
    .lte('stat_date', endDate)

  const totals = { impressions: 0, clicks: 0, conversions: 0, spend: 0 }
  const actionBreakdown: Record<string, number> = {}
  const actionValueBreakdown: Record<string, number> = {}

  for (const row of data ?? []) {
    totals.impressions += Number(row.impressions ?? 0)
    totals.clicks += Number(row.clicks ?? 0)
    totals.conversions += Number(row.conversions ?? 0)
    totals.spend += Number(row.spend ?? 0)

    const pd = row.platform_data as PlatformData
    for (const a of pd?.actions ?? []) {
      actionBreakdown[a.action_type] = (actionBreakdown[a.action_type] ?? 0) + parseInt(a.value ?? '0', 10)
    }
    for (const av of pd?.action_values ?? []) {
      actionValueBreakdown[av.action_type] = (actionValueBreakdown[av.action_type] ?? 0) + parseFloat(av.value ?? '0')
    }
  }

  return { ...totals, actionBreakdown, actionValueBreakdown, objectives }
}

export function buildReportMessage(
  clientName: string,
  accountName: string,
  platform: string,
  metrics: {
    impressions: number
    clicks: number
    conversions: number
    spend: number
    actionBreakdown: Record<string, number>
    actionValueBreakdown: Record<string, number>
    objectives: string[]
  },
  periodLabel: string,
  frequencyLabel: string,
): string {
  const now = new Date()
  const platformIcon = platform === 'meta' ? '📘 Meta' : '🔍 Google'
  const title = frequencyLabel ? `Relatório ${frequencyLabel}` : 'Relatório'

  let msg = `📊 *${title}*\n`
  msg += `🏢 *${clientName} — ${accountName}* (${platformIcon})\n`
  msg += `${periodLabel}\n\n`
  msg += `💰 *Investimento no período:* ${formatBRL(metrics.spend)}\n`

  if (metrics.impressions > 0 || metrics.clicks > 0) {
    const ctr = metrics.impressions > 0 ? ((metrics.clicks / metrics.impressions) * 100).toFixed(2) : '0.00'
    const cpc = metrics.clicks > 0 ? (metrics.spend / metrics.clicks) : 0

    msg += `\n📈 *Métricas:*\n`
    msg += `👁️ Impressões: ${metrics.impressions.toLocaleString('pt-BR')}\n`
    msg += `👆 Cliques: ${metrics.clicks.toLocaleString('pt-BR')}\n`
    msg += `📊 CTR: ${ctr}%\n`
    msg += `💲 CPC: ${formatBRL(cpc)}\n`

    const ab = metrics.actionBreakdown
    const avb = metrics.actionValueBreakdown

    // Deduplicated counts — never sum synonyms of the same conversion
    const purchases = Math.max(ab['offsite_conversion.fb_pixel_purchase'] ?? 0, ab['purchase'] ?? 0)
    const leads = Math.max(
      ab['offsite_conversion.fb_pixel_lead'] ?? 0,
      ab['lead'] ?? 0,
      ab['onsite_conversion.lead_grouped'] ?? 0,
    )
    const conversations = Math.max(
      ab['onsite_conversion.messaging_conversation_started_7d'] ?? 0,
      ab['onsite_conversion.messaging_first_reply'] ?? 0,
    )
    const purchaseRevenue = Math.max(
      avb['offsite_conversion.fb_pixel_purchase'] ?? 0,
      avb['purchase'] ?? 0,
    )

    // Primary type determined by actual conversion volume, not declared objective.
    // Objective is only used as a tiebreaker when leads === conversations.
    let reportType: 'sales' | 'leads' | 'messages' | 'generic'
    if (purchases > 0 && purchases >= leads && purchases >= conversations) {
      reportType = 'sales'
    } else if (leads > 0 && leads > conversations) {
      reportType = 'leads'
    } else if (conversations > 0 && conversations > leads) {
      reportType = 'messages'
    } else if (leads > 0 && leads === conversations) {
      const hasLeadObjective = metrics.objectives.some((o) => o?.toUpperCase().includes('LEAD') || o?.toUpperCase().includes('CONVERSIONS'))
      reportType = hasLeadObjective ? 'leads' : 'messages'
    } else if (leads > 0 || conversations > 0) {
      reportType = leads >= conversations ? 'leads' : 'messages'
    } else {
      reportType = 'generic'
    }

    const SECONDARY_THRESHOLD = 5

    if (reportType === 'sales') {
      const roas = metrics.spend > 0 && purchaseRevenue > 0 ? (purchaseRevenue / metrics.spend).toFixed(2) : null
      const cpa = purchases > 0 ? (metrics.spend / purchases) : 0

      if (purchases > 0 || purchaseRevenue > 0) {
        msg += `\n🛒 *Performance de vendas:*\n`
        if (purchases > 0) msg += `✅ Compras: ${purchases.toLocaleString('pt-BR')}\n`
        if (purchaseRevenue > 0) msg += `💰 Receita: ${formatBRL(purchaseRevenue)}\n`
        if (roas) msg += `📈 ROAS: ${roas}x\n`
        if (cpa > 0) msg += `🎯 CPA: ${formatBRL(cpa)}\n`
      }
      if (leads >= SECONDARY_THRESHOLD) msg += `📋 Leads: ${leads.toLocaleString('pt-BR')}\n`
      if (conversations >= SECONDARY_THRESHOLD) msg += `💬 Conversas: ${conversations.toLocaleString('pt-BR')}\n`
    } else if (reportType === 'leads') {
      const cpl = leads > 0 ? (metrics.spend / leads) : 0

      if (leads > 0) {
        msg += `\n📋 *Performance de leads:*\n`
        msg += `✅ Leads: ${leads.toLocaleString('pt-BR')}\n`
        if (cpl > 0) msg += `🎯 CPL: ${formatBRL(cpl)}\n`
      }
      if (conversations >= SECONDARY_THRESHOLD) msg += `💬 Conversas: ${conversations.toLocaleString('pt-BR')}\n`
    } else if (reportType === 'messages') {
      const cpm = conversations > 0 ? (metrics.spend / conversations) : 0

      if (conversations > 0) {
        msg += `\n💬 *Performance de mensagens:*\n`
        msg += `✅ Conversas iniciadas: ${conversations.toLocaleString('pt-BR')}\n`
        if (cpm > 0) msg += `🎯 Custo por conversa: ${formatBRL(cpm)}\n`
      }
      if (leads >= SECONDARY_THRESHOLD) msg += `📋 Leads: ${leads.toLocaleString('pt-BR')}\n`
    } else if (metrics.conversions > 0) {
      const cpa = metrics.spend / metrics.conversions
      msg += `✅ Conversões: ${metrics.conversions.toLocaleString('pt-BR')}\n`
      msg += `🎯 CPA: ${formatBRL(cpa)}\n`
    }
  }

  msg += `\n_Advezo • ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}_`
  return msg
}

export function isDue(config: {
  frequency: string
  send_hour: number
  send_day_of_week: number | null
  send_day_of_month: number | null
  last_sent_at: string | null
}): boolean {
  const now = new Date()
  if (now.getHours() !== config.send_hour) return false

  const lastSent = config.last_sent_at ? new Date(config.last_sent_at) : null

  if (config.frequency === 'daily') {
    if (!lastSent) return true
    return lastSent.toDateString() !== now.toDateString()
  }

  if (config.frequency === 'weekly') {
    const day = config.send_day_of_week ?? 1
    if (now.getDay() !== day) return false
    if (!lastSent) return true
    const msSince = now.getTime() - lastSent.getTime()
    return msSince >= 6 * 24 * 60 * 60 * 1000  // ≥6 days since last send
  }

  if (config.frequency === 'monthly') {
    const day = config.send_day_of_month ?? 1
    if (now.getDate() !== day) return false
    if (!lastSent) return true
    return (
      lastSent.getMonth() !== now.getMonth() ||
      lastSent.getFullYear() !== now.getFullYear()
    )
  }

  return false
}

export function startReportCron(): void {
  cron.schedule('* * * * *', async () => {
    try {
      const { data: configs } = await supabase
        .from('whatsapp_report_configs')
        .select(`
          id, recipient_phone, client_id, frequency, send_hour, send_day_of_week, send_day_of_month, last_sent_at,
          whatsapp_connections!inner(id, status),
          clients!inner(name, ad_accounts(id, account_name, platform, external_account_id))
        `)
        .eq('enabled', true)
        .eq('whatsapp_connections.status', 'connected')

      for (const cfg of configs ?? []) {
        if (!isDue(cfg)) continue
        const conn = cfg.whatsapp_connections as unknown as { id: string }
        const client = cfg.clients as unknown as { name: string; ad_accounts: { id: string; account_name: string | null; platform: string; external_account_id: string }[] }

        try {
          const period = getReportPeriod(cfg.frequency)
          const freqLabel = ({ daily: 'Diário', weekly: 'Semanal', biweekly: 'Quinzenal', monthly: 'Mensal' } as Record<string, string>)[cfg.frequency] ?? ''

          for (const account of client.ad_accounts ?? []) {
            try {
              const metrics = await fetchAccountMetrics(account.id, period.startDate, period.endDate)
              if (metrics.spend === 0 && metrics.impressions === 0) continue

              const message = buildReportMessage(
                client.name,
                account.account_name ?? account.external_account_id,
                account.platform,
                metrics,
                period.label,
                freqLabel,
              )
              await sendMessage(conn.id, cfg.recipient_phone, message)
              await new Promise(resolve => setTimeout(resolve, 2000))
            } catch (err) {
              console.error('[reports] send error for account', account.id, err)
            }
          }

          await supabase
            .from('whatsapp_report_configs')
            .update({ last_sent_at: new Date().toISOString() })
            .eq('id', cfg.id)
          console.log('[reports] sent report for config', cfg.id)
        } catch (err) {
          console.error('[reports] cron error for config', cfg.id, err)
        }
      }
    } catch (err) {
      console.error('[reports] cron error', err)
    }
  })

  console.log('[reports] cron started — runs every minute')
}
