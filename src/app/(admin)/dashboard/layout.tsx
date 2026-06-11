import { createClient } from '@/lib/supabase/server'
import { Shell } from '@/components/layout/shell'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { Plus } from 'lucide-react'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // alert_events table is created in E4 — query through untyped client to avoid compile error
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyClient = supabase as any
  let alertCount = 0
  try {
    const { count } = await anyClient
      .from('alert_events')
      .select('id', { count: 'exact', head: true })
      .is('acknowledged_at', null)
    alertCount = count ?? 0
  } catch {
    alertCount = 0
  }

  return (
    <Shell
      role="super_admin"
      pageTitle="Dashboard"
      userEmail={user?.email}
      alertCount={alertCount}
      headerActions={
        <Button size="sm" variant="secondary" asChild>
          <Link href="/dashboard/workspaces/new">
            <Plus className="h-3.5 w-3.5" />
            Novo workspace
          </Link>
        </Button>
      }
    >
      {children}
    </Shell>
  )
}
