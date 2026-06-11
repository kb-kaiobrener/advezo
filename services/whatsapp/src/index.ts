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
import { startSession, stopSession, sendMessage, getStatus } from './sessions'
import { startReportCron } from './reports'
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

// ── Startup: restore active sessions ────────────────────────────────────────

async function restoreSessions(): Promise<void> {
  const { data } = await supabase
    .from('whatsapp_connections')
    .select('id')
    .neq('status', 'disconnected')

  for (const conn of data ?? []) {
    try {
      startSession(conn.id)
      console.log('[startup] restoring session', conn.id)
    } catch (err) {
      console.error('[startup] failed to restore session', conn.id, err)
    }
  }
}

app.listen(PORT, async () => {
  console.log(`[whatsapp-service] listening on :${PORT}`)
  await restoreSessions()
  startReportCron()
  startAlertCron()
})
