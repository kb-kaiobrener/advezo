import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Shell } from '@/components/layout/shell'

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: member } = await supabase
    .from('workspace_members')
    .select('role, workspace_id')
    .eq('user_id', user.id)
    .order('role', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!member || member.role === 'client') redirect('/')

  let workspaceName: string | undefined
  if (member.role === 'owner' && member.workspace_id) {
    const { data: ws } = await supabase
      .from('workspaces')
      .select('name')
      .eq('id', member.workspace_id)
      .single()
    workspaceName = ws?.name ?? undefined
  }

  return (
    <Shell
      role={member.role as 'super_admin' | 'owner'}
      workspaceId={member.role === 'owner' ? member.workspace_id : undefined}
      workspaceName={workspaceName}
      pageTitle="Configurações"
      userEmail={user.email}
    >
      {children}
    </Shell>
  )
}
