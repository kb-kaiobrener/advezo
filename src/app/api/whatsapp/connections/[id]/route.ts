import type { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { callWhatsappService } from '@/lib/whatsapp/service'

// GET — returns current qr_code + status (polled by the browser)
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const admin = createAdminClient()
  const { data } = await admin
    .from('whatsapp_connections')
    .select('id, label, phone_number, display_name, status, qr_code, last_seen_at')
    .eq('id', id)
    .single()

  if (!data) return Response.json({ error: 'Not found' }, { status: 404 })

  return Response.json({
    id: data.id,
    label: data.label,
    phoneNumber: data.phone_number,
    displayName: data.display_name,
    status: data.status,
    qrCode: data.qr_code,
    lastSeenAt: data.last_seen_at,
  })
}

// DELETE — disconnect and remove connection
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const admin = createAdminClient()

  const { data: conn } = await admin
    .from('whatsapp_connections')
    .select('id')
    .eq('id', id)
    .single()

  if (!conn) return Response.json({ error: 'Not found' }, { status: 404 })

  void callWhatsappService('DELETE', `/connections/${id}`).catch(() => null)
  await admin.from('whatsapp_connections').delete().eq('id', id)

  return Response.json({ deleted: true })
}

// PATCH — restart session (reconnect after disconnect)
export async function PATCH(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const admin = createAdminClient()

  await admin
    .from('whatsapp_connections')
    .update({ status: 'connecting', qr_code: null })
    .eq('id', id)

  void callWhatsappService('POST', `/connections/${id}/start`).catch(err => {
    console.error('[connections PATCH] service start error', err)
  })

  return Response.json({ restarted: true })
}
