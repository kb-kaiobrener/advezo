import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { ClientsClient } from './clients-client'

export const metadata: Metadata = { title: 'Clientes' }

export default async function ClientsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: workspaceId } = await params
  const supabase = await createClient()

  const { data: clients } = await supabase
    .from('clients')
    .select('id, name, email, status, platforms, auth_user_id, created_at')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })

  if (!clients) notFound()

  return <ClientsClient clients={clients} workspaceId={workspaceId} />
}
