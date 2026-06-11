import type { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { callWhatsappService } from '@/lib/whatsapp/service'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const workspaceId = req.nextUrl.searchParams.get('workspaceId')
  if (!workspaceId) return Response.json({ error: 'workspaceId required' }, { status: 400 })

  const admin = createAdminClient()
  const { data } = await admin
    .from('whatsapp_connections')
    .select('id, label, phone_number, display_name, status, created_at, last_seen_at')
    .eq('workspace_id', workspaceId)
    .order('created_at')

  return Response.json({ connections: data ?? [] })
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json() as { workspaceId?: string; label?: string }
  const { workspaceId, label } = body
  if (!workspaceId) return Response.json({ error: 'workspaceId required' }, { status: 400 })

  const admin = createAdminClient()
  const { data: conn, error } = await admin
    .from('whatsapp_connections')
    .insert({
      workspace_id: workspaceId,
      label: label?.trim() || null,
      status: 'disconnected',
      created_by: user.id,
    })
    .select('id, label, status')
    .single()

  if (error || !conn) {
    return Response.json({ error: error?.message ?? 'Failed to create connection' }, { status: 500 })
  }

  // Tell the service to start the session (fire-and-forget)
  void callWhatsappService('POST', `/connections/${conn.id}/start`).catch(err => {
    console.error('[connections POST] service start error', err)
  })

  return Response.json({ connection: conn })
}
