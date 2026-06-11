import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { WhatsappClient } from './whatsapp-client'

export default async function WhatsappSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: workspaceId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const admin = createAdminClient()
  const { data: connections } = await admin
    .from('whatsapp_connections')
    .select('id, label, phone_number, display_name, status, created_at, last_seen_at')
    .eq('workspace_id', workspaceId)
    .order('created_at')

  return (
    <div className="p-6 max-w-3xl space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-zinc-900">WhatsApp</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Conecte contas WhatsApp para envio de relatórios e alertas automáticos.
        </p>
      </div>

      <WhatsappClient
        workspaceId={workspaceId}
        initialConnections={connections ?? []}
      />
    </div>
  )
}
