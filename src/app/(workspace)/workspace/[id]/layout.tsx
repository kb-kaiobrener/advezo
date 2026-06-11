import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Shell } from '@/components/layout/shell'

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: member } = await supabase
    .from('workspace_members')
    .select('role, workspace_id')
    .eq('user_id', user.id)
    .eq('workspace_id', id)
    .single()

  if (!member || (member.role !== 'owner' && member.role !== 'super_admin')) {
    redirect('/')
  }

  const shellRole = member.role as 'owner' | 'super_admin'

  const [{ data: workspace }, { count: alertCount }] = await Promise.all([
    supabase
      .from('workspaces')
      .select('name')
      .eq('id', id)
      .single(),
    supabase
      .from('alert_events')
      .select('*', { count: 'exact', head: true })
      .eq('workspace_id', id)
      .is('acknowledged_at', null),
  ])

  return (
    <Shell
      role={shellRole}
      workspaceId={id}
      workspaceName={workspace?.name}
      pageTitle={workspace?.name ?? 'Workspace'}
      userEmail={user.email}
      alertCount={alertCount ?? 0}
      monitorHref={`/workspace/${id}/monitor`}
    >
      {children}
    </Shell>
  )
}
