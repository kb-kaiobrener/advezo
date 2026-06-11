import cron from 'node-cron'
import { supabase } from './db'
import { sendMessage } from './sessions'

interface AdAccount {
  account_name: string | null
  external_account_id: string
  platform: string
  monthly_spend: number | null
  monthly_budget: number | null
  account_currency: string | null
}

function formatBRL(n: number, currency = 'BRL'): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency', currency, maximumFractionDigits: 2,
  }).format(n)
}

function buildReportMessage(clientName: string, accounts: AdAccount[]): string {
  const now = new Date()
  const dateStr = now.toLocaleDateString('pt-BR')

  const totalSpend = accounts.reduce((s, a) => s + (a.monthly_spend ?? 0), 0)
  const totalBudget = accounts.reduce((s, a) => s + (a.monthly_budget ?? 0), 0)

  let msg = `📊 *Relatório — ${clientName}*\n`
  msg += `📅 ${dateStr}\n\n`
  msg += `*Resumo mensal:*\n`
  msg += `💰 Gasto: ${formatBRL(totalSpend)}\n`

  if (totalBudget > 0) {
    const pct = ((totalSpend / totalBudget) * 100).toFixed(1)
    msg += `🎯 Orçamento: ${formatBRL(totalBudget)} (${pct}% consumido)\n`
    const remaining = totalBudget - totalSpend
    if (remaining > 0) msg += `📦 Disponível: ${formatBRL(remaining)}\n`
  }

  if (accounts.length > 0) {
    msg += `\n*Contas (${accounts.length}):*\n`
    for (const a of accounts) {
      const platform = a.platform === 'meta' ? '📘 Meta' : '🔍 Google'
      const name = a.account_name ?? a.external_account_id
      const spend = formatBRL(a.monthly_spend ?? 0, a.account_currency ?? 'BRL')
      msg += `• ${platform} — ${name}: ${spend}\n`
    }
  }

  msg += `\n_Advezo • ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}_`
  return msg
}

function isDue(config: {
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
          id, recipient_phone, frequency, send_hour, send_day_of_week, send_day_of_month, last_sent_at,
          whatsapp_connections!inner(id, status),
          clients!inner(name, ad_accounts(account_name, external_account_id, platform, monthly_spend, monthly_budget, account_currency))
        `)
        .eq('enabled', true)
        .eq('whatsapp_connections.status', 'connected')

      for (const cfg of configs ?? []) {
        if (!isDue(cfg)) continue
        const conn = cfg.whatsapp_connections as unknown as { id: string }
        const client = cfg.clients as unknown as { name: string; ad_accounts: AdAccount[] }

        try {
          const message = buildReportMessage(client.name, client.ad_accounts ?? [])
          await sendMessage(conn.id, cfg.recipient_phone, message)
          await supabase
            .from('whatsapp_report_configs')
            .update({ last_sent_at: new Date().toISOString() })
            .eq('id', cfg.id)
          console.log('[reports] sent report for config', cfg.id)
        } catch (err) {
          console.error('[reports] send error', cfg.id, err)
        }
      }
    } catch (err) {
      console.error('[reports] cron error', err)
    }
  })

  console.log('[reports] cron started — runs every minute')
}
