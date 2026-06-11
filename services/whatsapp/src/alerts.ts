import cron from 'node-cron'
import { supabase } from './db'
import { sendMessage } from './sessions'

const THREE_HOURS_MS = 3 * 60 * 60 * 1000

function buildAlertMessage(alertType: string, accountName: string, payload: Record<string, unknown>): string {
  const name = accountName || 'Conta'
  switch (alertType) {
    case 'spend_threshold':
      return (
        `⚠️ *Alerta de verba — ${name}*\n\n` +
        `A conta atingiu *${payload.threshold_pct as number}%* do orçamento mensal.\n` +
        `Consumo atual: ${(payload.current_pct as number)?.toFixed(1) ?? '?'}%`
      )
    case 'inactive':
      return (
        `😴 *Conta inativa — ${name}*\n\n` +
        `Sem gasto nos últimos *${payload.inactive_days as number ?? 7} dias*.\n` +
        `Verifique se as campanhas estão ativas.`
      )
    case 'token_expiring':
      return (
        `🔑 *Token expirando — ${name}*\n\n` +
        `O token expira em *${payload.days_remaining as number ?? '?'} dia(s)*.\n` +
        `Acesse o Advezo para reconectar a conta.`
      )
    default:
      return `🚨 *Alerta — ${name}*\n\nVerifique a conta no painel Advezo.`
  }
}

export function startAlertCron(): void {
  // Runs every 5 minutes
  cron.schedule('*/5 * * * *', async () => {
    try {
      const { data: connections } = await supabase
        .from('whatsapp_connections')
        .select('id, workspace_id')
        .eq('status', 'connected')

      for (const conn of connections ?? []) {
        // Get unacked alerts for this workspace
        const { data: alerts } = await supabase
          .from('alert_events')
          .select('id, type, payload, ad_account_id, ad_accounts!inner(account_name, external_account_id, client_id)')
          .eq('workspace_id', conn.workspace_id)
          .is('acknowledged_at', null)

        // Get report configs → maps client → recipient phone
        const { data: configs } = await supabase
          .from('whatsapp_report_configs')
          .select('client_id, recipient_phone')
          .eq('connection_id', conn.id)
          .eq('enabled', true)

        const recipientByClient: Record<string, string> = {}
        for (const c of configs ?? []) {
          recipientByClient[c.client_id] = c.recipient_phone
        }

        const cooldownCutoff = new Date(Date.now() - THREE_HOURS_MS).toISOString()

        for (const alert of alerts ?? []) {
          const account = alert.ad_accounts as unknown as {
            account_name: string | null
            external_account_id: string
            client_id: string
          }
          const recipientPhone = recipientByClient[account.client_id]
          if (!recipientPhone) continue

          // Rate-limit check: no same alert type for this account in last 3h
          const { data: recent } = await supabase
            .from('whatsapp_alert_logs')
            .select('id')
            .eq('connection_id', conn.id)
            .eq('ad_account_id', alert.ad_account_id)
            .eq('alert_type', alert.type)
            .gte('sent_at', cooldownCutoff)
            .limit(1)
            .single()

          if (recent) continue  // still within cooldown

          const accountName = account.account_name ?? account.external_account_id
          const payload = (typeof alert.payload === 'object' && alert.payload !== null)
            ? alert.payload as Record<string, unknown>
            : {}

          try {
            const message = buildAlertMessage(alert.type, accountName, payload)
            await sendMessage(conn.id, recipientPhone, message)
            await supabase.from('whatsapp_alert_logs').insert({
              connection_id: conn.id,
              ad_account_id: alert.ad_account_id,
              alert_type: alert.type,
              recipient_phone: recipientPhone,
            })
            console.log('[alerts] sent alert', alert.type, alert.ad_account_id)
          } catch (err) {
            console.error('[alerts] send error', alert.id, err)
          }
        }
      }
    } catch (err) {
      console.error('[alerts] cron error', err)
    }
  })

  console.log('[alerts] cron started — runs every 5 minutes')
}
