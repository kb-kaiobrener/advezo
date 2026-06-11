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

async function handleCtwaMessage(connectionId: string, message: Message): Promise<void> {
  const raw = message as unknown as { _data?: { referral?: CtwaReferral } }
  const referral = raw._data?.referral
  if (!referral?.ctwa_clid) return

  // Look up workspace_id + best-guess client_id from report configs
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
}

const sessions = new Map<string, SessionState>()

// AUTH_DIR must be a persistent directory in production (not /tmp)
const AUTH_DIR = process.env.AUTH_DIR ?? './.wwebjs_auth'

export function startSession(connectionId: string): void {
  if (sessions.has(connectionId)) return

  const client = new Client({
    authStrategy: new LocalAuth({ clientId: connectionId, dataPath: AUTH_DIR }),
    puppeteer: {
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
      headless: true,
    },
  })

  sessions.set(connectionId, { client, status: 'connecting' })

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
    sessions.set(connectionId, { client, status: 'connected' })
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

  client.on('disconnected', async (reason) => {
    sessions.set(connectionId, { client, status: 'disconnected' })
    await supabase
      .from('whatsapp_connections')
      .update({ status: 'disconnected', last_seen_at: new Date().toISOString() })
      .eq('id', connectionId)
    console.log('[session] disconnected', connectionId, reason)
  })

  client.initialize().catch(async (err) => {
    console.error('[session] initialize error', connectionId, err)
    sessions.delete(connectionId)
    await supabase
      .from('whatsapp_connections')
      .update({ status: 'disconnected' })
      .eq('id', connectionId)
  })
}

export async function stopSession(connectionId: string): Promise<void> {
  const session = sessions.get(connectionId)
  if (!session) return
  try {
    await session.client.destroy()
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
