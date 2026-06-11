import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export default async function RootPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: member } = await supabase
    .from('workspace_members')
    .select('role, workspace_id')
    .eq('user_id', user.id)
    .single()

  if (!member) {
    redirect('/login')
  }

  switch (member.role) {
    case 'super_admin':
      redirect('/dashboard')
    case 'owner':
      redirect(`/workspace/${member.workspace_id}`)
    default:
      redirect('/client/reports')
  }
}
