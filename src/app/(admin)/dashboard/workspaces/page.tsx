import { createClient } from '@/lib/supabase/server'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Building2, Plus, MoreHorizontal } from 'lucide-react'
import { formatDate } from '@/lib/utils'
import type { Metadata } from 'next'
import { WorkspacesClient } from './workspaces-client'

export const metadata: Metadata = { title: 'Workspaces' }

export default async function WorkspacesPage() {
  const supabase = await createClient()

  const { data: workspaces } = await supabase
    .from('workspaces')
    .select('id, name, status, created_at, owner_id')
    .order('created_at', { ascending: false })

  const { data: members } = await supabase
    .from('workspace_members')
    .select('workspace_id, role')
    .eq('role', 'client')

  const clientsByWorkspace = (members ?? []).reduce<Record<string, number>>((acc, m) => {
    acc[m.workspace_id] = (acc[m.workspace_id] ?? 0) + 1
    return acc
  }, {})

  const rows = (workspaces ?? []).map((ws) => ({
    ...ws,
    clientCount: clientsByWorkspace[ws.id] ?? 0,
  }))

  return <WorkspacesClient workspaces={rows} />
}
