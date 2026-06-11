import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { LeadsClient } from './leads-client'

export const metadata: Metadata = { title: 'Leads' }

export default async function LeadsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: workspaceId } = await params
  const supabase = await createClient()

  const { data: workspace } = await supabase
    .from('workspaces')
    .select('id, name')
    .eq('id', workspaceId)
    .single()

  if (!workspace) notFound()

  const admin = createAdminClient()

  // Last 500 lead events for this workspace, newest first
  const { data: events } = await admin
    .from('lead_events')
    .select('id, link_id, client_id, source, utm_source, utm_medium, utm_campaign, utm_content, ctwa_clid, fbclid, gclid, conversions_api_sent_at, created_at')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(500)

  // Aggregate counts
  const total = events?.length ?? 0
  const fromMeta = events?.filter(e => e.source === 'meta').length ?? 0
  const fromGoogle = events?.filter(e => e.source === 'google').length ?? 0
  const fromOther = events?.filter(e => e.source === 'other').length ?? 0
  const withCapi = events?.filter(e => e.conversions_api_sent_at).length ?? 0

  // Clients list for filter
  const { data: clients } = await supabase
    .from('clients')
    .select('id, name')
    .eq('workspace_id', workspaceId)
    .eq('status', 'active')
    .order('name')

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900">Leads</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Leads capturados via links de rastreamento e CTWA
        </p>
      </div>

      <LeadsClient
        workspaceId={workspaceId}
        events={events ?? []}
        clients={clients ?? []}
        stats={{ total, fromMeta, fromGoogle, fromOther, withCapi }}
      />
    </div>
  )
}
