import { Client, LocalAuth, type Message } from 'whatsapp-web.js'
import QRCode from 'qrcode'
import { supabase } from './db'

// CTWA referral shape from whatsapp-web.js _data
interface CtwaReferral {
  ctwa_clid?: string
  source_url?: string
  source_id?: string
  source_type?: string
}

const NEXT_APP_URL = process.env.NEXT_APP_URL ?? 'http://localhost:3000'
const API_KEY = process.env.WHATSAPP_SERVICE_API_KEY ?? ''

// Exponential-ish retry schedule: 5s → 15s → 45s, then give up
const RETRY_DELAYS_MS = [5_000, 15_000, 45_000]
const HEARTBEAT_MS = 2 * 60 * 1000 // 2 minutes

async function handleCtwaMessage(connectionId: string, message: Message): Promise<void> {
  const raw = message as unknown as { _data?: { referral?: CtwaReferral } }
  const referral = raw._data?.referral
  if (!referral?.ctwa_clid) return

  const { data: conn } = await supabase
    .from('whatsapp_connections')
    .select('workspace_id')
    .eq('id', connectionId)
    .single()

  if (!conn) return

  const { data: config } = await supabase
    .from('whatsapp_report_configs')
    .select('client_id')
    .eq('connection_id', connectionId)
    .limit(1)
    .maybeSingle()

  const senderPhone = (message.from ?? '').replace('@c.us', '').replace(/\D/g, '')

  try {
    await fetch(`${NEXT_APP_URL}/api/leads/ctwa`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
      body: JSON.stringify({
        connectionId,
        workspaceId: conn.workspace_id,
        clientId: config?.client_id ?? null,
        ctwaClid: referral.ctwa_clid,
        senderPhone: senderPhone || null,
        sourceUrl: referral.source_url ?? null,
        sourceId: referral.source_id ?? null,
      }),
    })
  } catch (err) {
    console.error('[session] ctwa webhook error', err)
  }
}

interface SessionState {
  client: Client
  status: 'connecting' | 'connected' | 'disconnected'
  retryCount: number
  retryTimeout?: ReturnType<typeof setTimeout>
  heartbeatInterval?: ReturnType<typeof setInterval>
}

const sessions = new Map<string, SessionState>()

// AUTH_DIR must be a persistent directory in production (not /tmp)
const AUTH_DIR = process.env.AUTH_DIR ?? './.wwebjs_auth'

function clearTimers(state: SessionState): void {
  if (state.retryTimeout) {
    clearTimeout(state.retryTimeout)
    state.retryTimeout = undefined
  }
  if (state.heartbeatInterval) {
    clearInterval(state.heartbeatInterval)
    state.heartbeatInterval = undefined
  }
}

// Schedule the next reconnect attempt based on state.retryCount.
// If retries are exhausted, marks the connection as permanently disconnected in the DB.
function scheduleRetry(connectionId: string): void {
  const state = sessions.get(connectionId)
  if (!state) return

  if (state.retryCount >= RETRY_DELAYS_MS.length) {
    sessions.delete(connectionId)
    void supabase
      .from('whatsapp_connections')
      .update({ status: 'disconnected', last_seen_at: new Date().toISOString() })
      .eq('id', connectionId)
    console.log('[session] retries exhausted, marking disconnected', connectionId)
    return
  }

  const delay = RETRY_DELAYS_MS[state.retryCount]
  console.log(`[session] retry ${state.retryCount + 1}/${RETRY_DELAYS_MS.length} in ${delay / 1000}s`, connectionId)

  state.retryTimeout = setTimeout(() => {
    void rebuildSession(connectionId)
  }, delay)
}

// Destroy the existing client (if any) and start a fresh one with incremented retry count.
// Pass resetRetry=true for explicit user-initiated reconnects to reset the counter.
async function rebuildSession(connectionId: string, resetRetry = false): Promise<void> {
  const state = sessions.get(connectionId)
  const nextRetry = resetRetry ? 0 : (state?.retryCount ?? 0) + 1
  if (state) {
    clearTimers(state)
    try { await state.client.destroy() } catch { /* ignore */ }
    sessions.delete(connectionId)
  }
  launchClient(connectionId, nextRetry)
}

async function runHeartbeat(connectionId: string): Promise<void> {
  const state = sessions.get(connectionId)
  if (!state || state.status !== 'connected') return

  try {
    const waState = await (state.client as unknown as { getState: () => Promise<string> }).getState()
    if (waState !== 'CONNECTED') throw new Error(`WA state: ${waState}`)
  } catch (err) {
    console.warn('[session] heartbeat failed, rebuilding', connectionId, err instanceof Error ? err.message : err)
    const s = sessions.get(connectionId)
    if (s) {
      clearTimers(s)
      s.status = 'disconnected'
    }
    void rebuildSession(connectionId)
  }
}

function launchClient(connectionId: string, retryCount = 0): void {
  const client = new Client({
    authStrategy: new LocalAuth({ clientId: connectionId, dataPath: AUTH_DIR }),
    puppeteer: {
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
      headless: true,
    },
  })

  const state: SessionState = { client, status: 'connecting', retryCount }
  sessions.set(connectionId, state)

  client.on('qr', async (qr) => {
    try {
      const qrBase64 = await QRCode.toDataURL(qr)
      await supabase
        .from('whatsapp_connections')
        .update({ qr_code: qrBase64, status: 'connecting' })
        .eq('id', connectionId)
    } catch (err) {
      console.error('[session] qr update error', connectionId, err)
    }
  })

  client.on('ready', async () => {
    const info = (client as unknown as { info?: { wid?: { user?: string }; pushname?: string } }).info
    const s = sessions.get(connectionId)
    if (s) {
      clearTimers(s)
      s.status = 'connected'
      s.retryCount = 0
      s.heartbeatInterval = setInterval(() => void runHeartbeat(connectionId), HEARTBEAT_MS)
    }
    await supabase
      .from('whatsapp_connections')
      .update({
        status: 'connected',
        qr_code: null,
        phone_number: info?.wid?.user ?? null,
        display_name: info?.pushname ?? null,
        last_seen_at: new Date().toISOString(),
      })
      .eq('id', connectionId)
    console.log('[session] connected', connectionId, info?.wid?.user)
  })

  client.on('message', (msg) => {
    void handleCtwaMessage(connectionId, msg)
  })

  client.on('disconnected', (reason) => {
    console.log('[session] disconnected, will retry', connectionId, reason)
    const s = sessions.get(connectionId)
    if (s) {
      clearTimers(s)
      s.status = 'disconnected'
    }
    // Don't mark DB as disconnected yet — attempt reconnect first
    scheduleRetry(connectionId)
  })

  client.initialize().catch((err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[session] initialize error', connectionId, msg)
    const s = sessions.get(connectionId)

    // Puppeteer/Chromium browser crash — destroy and rebuild clean
    const isBrowserCrash = msg.includes('detached Frame') || msg.includes('Target closed') ||
      msg.includes('Session closed') || msg.includes('Protocol error') || msg.includes('Browser')

    if (isBrowserCrash) {
      console.log('[session] browser crash detected, rebuilding', connectionId)
      if (s) clearTimers(s)
      sessions.delete(connectionId)
      // Brief delay to let the OS clean up the browser process
      setTimeout(() => launchClient(connectionId, (s?.retryCount ?? 0) + 1), 3_000)
    } else {
      if (s) {
        clearTimers(s)
        s.status = 'disconnected'
      }
      scheduleRetry(connectionId)
    }
  })
}

// Start a session. If one already exists and is disconnected (e.g. called from
// the PATCH /reconnect endpoint), tear down the old client and rebuild.
export function startSession(connectionId: string): void {
  const existing = sessions.get(connectionId)
  if (existing) {
    if (existing.status === 'disconnected') {
      // Explicit reconnect — reset retry counter so the user gets the full 3 attempts again
      void rebuildSession(connectionId, true)
    }
    // If connecting or connected, nothing to do
    return
  }
  launchClient(connectionId)
}

export async function stopSession(connectionId: string): Promise<void> {
  const state = sessions.get(connectionId)
  if (!state) return
  clearTimers(state)
  try {
    await state.client.destroy()
  } catch {
    // ignore destroy errors
  }
  sessions.delete(connectionId)
}

export async function sendMessage(connectionId: string, phone: string, message: string): Promise<void> {
  const session = sessions.get(connectionId)
  if (!session || session.status !== 'connected') {
    throw new Error('WhatsApp não conectado')
  }
  const chatId = `${phone.replace(/\D/g, '')}@c.us`
  await (session.client as unknown as { sendMessage: (id: string, msg: string) => Promise<void> }).sendMessage(chatId, message)
}

export function getStatus(connectionId: string): string {
  return sessions.get(connectionId)?.status ?? 'disconnected'
}

export function listSessions(): string[] {
  return Array.from(sessions.keys())
}
