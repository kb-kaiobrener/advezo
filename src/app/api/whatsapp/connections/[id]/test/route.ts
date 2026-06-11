import type { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { callWhatsappService } from '@/lib/whatsapp/service'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await req.json() as { phone?: string }
  if (!body.phone) return Response.json({ error: 'phone required' }, { status: 400 })

  try {
    await callWhatsappService('POST', `/connections/${id}/send`, {
      phone: body.phone,
      message: `✅ *Teste — Advezo*\n\nMensagem de teste enviada com sucesso!\n_${new Date().toLocaleString('pt-BR')}_`,
    })
    return Response.json({ sent: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return Response.json({ error: message }, { status: 500 })
  }
}
