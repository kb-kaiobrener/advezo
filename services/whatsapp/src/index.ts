import 'dotenv/config'

/**
 * Advezo WhatsApp Service
 *
 * Standalone Node.js process — NOT for Vercel/serverless.
 * Deploy on a VPS or container platform (Railway, Fly.io, Render, etc.)
 *
 * Required env vars:
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *   WHATSAPP_SERVICE_API_KEY   — shared secret with the Next.js app
 *   PORT                        — default 3001
 *   AUTH_DIR                    — persistent path for WA session files, default ./.wwebjs_auth
 */

import express from 'express'
import { startSession, stopSession, sendMessage, getStatus, listSessions } from './sessions'
import { startReportCron, buildReportMessage, fetchAccountMetrics, getReportPeriod } from './reports'
import { startAlertCron } from './alerts'
import { supabase } from './db'

const app = express()
app.use(express.json())

const PORT = process.env.PORT ?? 3001
const API_KEY = process.env.WHATSAPP_SERVICE_API_KEY ?? ''

function auth(req: express.Request, res: express.Response, next: express.NextFunction): void {
  if (!API_KEY || req.headers['x-api-key'] !== API_KEY) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }
  next()
}

// ── Health ──────────────────────────────────────────────────────────────────

app.get('/health', (_req, res) => res.json({ ok: true }))

// ── Start a session for a connection ────────────────────────────────────────

app.post('/connections/:id/start', auth, (req, res) => {
  startSession(req.params.id)
  res.json({ started: true })
})

// ── Stop (disconnect) a session ──────────────────────────────────────────────

app.delete('/connections/:id', auth, async (req, res) => {
  await stopSession(req.params.id)
  res.json({ stopped: true })
})

// ── Get in-memory status (the DB is authoritative, this is supplementary) ───

app.get('/connections/:id/status', auth, (req, res) => {
  res.json({ status: getStatus(req.params.id) })
})

// ── Send a test message ──────────────────────────────────────────────────────

app.post('/connections/:id/send', auth, async (req, res) => {
  const { phone, message } = req.body as { phone?: string; message?: string }
  if (!phone || !message) {
    res.status(400).json({ error: 'phone and message are required' })
    return
  }
  try {
    await sendMessage(req.params.id, phone, message)
    res.json({ sent: true })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    res.status(500).json({ error: msg })
  }
})

// ── Send a report immediately (bypass schedule) ──────────────────────────────

app.post('/reports/:configId/send-now', auth, async (req, res) => {
  try {
    const { data: cfg, error } = await supabase
      .from('whatsapp_report_configs')
      .select(`
        id, recipient_phone, frequency,
        whatsapp_connections!inner(id, status),
        clients!inner(name, ad_accounts(id, account_name, platform, external_account_id))
      `)
      .eq('id', req.params.configId)
      .eq('whatsapp_connections.status', 'connected')
      .single()

    if (error || !cfg) {
      res.status(404).json({ error: 'Config not found or connection offline' })
      return
    }

    const conn = cfg.whatsapp_connections as unknown as { id: string }
    const client = cfg.clients as unknown as { name: string; ad_accounts: { id: string; account_name: string | null; platform: string; external_account_id: string }[] }
    const period = getReportPeriod((cfg as any).frequency as string)
    const freqLabel = ({ daily: 'Diário', weekly: 'Semanal', biweekly: 'Quinzenal', monthly: 'Mensal' } as Record<string, string>)[(cfg as any).frequency as string] ?? ''

    let sent = 0
    for (const account of client.ad_accounts ?? []) {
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
      sent++
      await new Promise(resolve => setTimeout(resolve, 2000))
    }

    await supabase
      .from('whatsapp_report_configs')
      .update({ last_sent_at: new Date().toISOString() })
      .eq('id', cfg.id)

    res.json({ sent, phone: cfg.recipient_phone })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    res.status(500).json({ error: msg })
  }
})

// ── Startup: restore active sessions ────────────────────────────────────────

async function restoreSessions(): Promise<void> {
  // Find connections that were active when the service last ran
  const { data } = await supabase
    .from('whatsapp_connections')
    .select('id')
    .neq('status', 'disconnected')

  const ids = (data ?? []).map((c) => c.id)
  if (ids.length === 0) return

  // Mark as 'connecting' so the report cron skips them until they're truly ready
  await supabase
    .from('whatsapp_connections')
    .update({ status: 'connecting' })
    .in('id', ids)

  for (const id of ids) {
    try {
      startSession(id)
      console.log('[startup] restoring session', id)
    } catch (err) {
      console.error('[startup] failed to restore session', id, err)
    }
  }
}

async function gracefulShutdown(): Promise<void> {
  console.log('[whatsapp-service] shutting down, marking connections as disconnected...')
  const ids = listSessions()
  await Promise.allSettled(ids.map((id) => stopSession(id)))
  if (ids.length > 0) {
    await supabase
      .from('whatsapp_connections')
      .update({ status: 'disconnected' })
      .in('id', ids)
  }
  process.exit(0)
}

process.on('SIGTERM', () => void gracefulShutdown())
process.on('SIGINT', () => void gracefulShutdown())

app.listen(PORT, async () => {
  console.log(`[whatsapp-service] listening on :${PORT}`)
  await restoreSessions()
  startReportCron()
  startAlertCron()
})
