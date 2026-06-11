import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { CampaignWizard } from './wizard'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function NewCampaignPage({ params }: PageProps) {
  const { id: workspaceId } = await params
  const supabase = await createClient()

  const [{ data: workspace }, { data: clients }, { data: adAccounts }] = await Promise.all([
    supabase.from('workspaces').select('id').eq('id', workspaceId).single(),
    supabase
      .from('clients')
      .select('id, name')
      .eq('workspace_id', workspaceId)
      .eq('status', 'active')
      .order('name'),
    supabase
      .from('ad_accounts')
      .select('id, platform, account_name, external_account_id, client_id, status')
      .eq('workspace_id', workspaceId)
      .neq('status', 'disconnected')
      .order('account_name'),
  ])

  if (!workspace) notFound()

  return (
    <CampaignWizard
      workspaceId={workspaceId}
      clients={clients ?? []}
      adAccounts={adAccounts ?? []}
    />
  )
}
