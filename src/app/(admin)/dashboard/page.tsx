import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Building2, Users, AlertTriangle, ArrowRight, TrendingUp } from 'lucide-react'
import Link from 'next/link'
import { formatDate } from '@/lib/utils'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Dashboard' }

export default async function DashboardPage() {
  const supabase = await createClient()

  const [workspacesResult, membersResult] = await Promise.all([
    supabase
      .from('workspaces')
      .select('id, name, status, created_at, owner_id')
      .order('created_at', { ascending: false }),
    supabase
      .from('workspace_members')
      .select('workspace_id, role')
      .eq('role', 'client'),
  ])

  const workspaces = workspacesResult.data ?? []
  const clientMembers = membersResult.data ?? []

  const activeWorkspaces = workspaces.filter((w) => w.status === 'active')
  const archivedWorkspaces = workspaces.filter((w) => w.status === 'archived')

  // Count clients per workspace
  const clientsByWorkspace = clientMembers.reduce<Record<string, number>>((acc, m) => {
    acc[m.workspace_id] = (acc[m.workspace_id] ?? 0) + 1
    return acc
  }, {})

  return (
    <div className="p-6 space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard
          label="Workspaces Ativos"
          value={activeWorkspaces.length}
          icon={Building2}
          description={archivedWorkspaces.length > 0 ? `${archivedWorkspaces.length} arquivados` : undefined}
        />
        <KpiCard
          label="Total de Clientes"
          value={clientMembers.length}
          icon={Users}
          description="em todos os workspaces"
        />
        <KpiCard
          label="Alertas Ativos"
          value={0}
          icon={AlertTriangle}
          description="nenhum alerta no momento"
          highlight={false}
        />
      </div>

      {/* Workspaces Table */}
      <Card>
        <CardHeader>
          <CardTitle>Workspaces</CardTitle>
          <Button size="sm" variant="secondary" asChild>
            <Link href="/dashboard/workspaces">
              Ver todos
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50/50">
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Workspace
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Clientes
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Status
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Criado em
                </th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {workspaces.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <Building2 className="mx-auto h-8 w-8 text-zinc-300 mb-2" />
                    <p className="text-sm text-zinc-500">Nenhum workspace criado ainda.</p>
                    <Button size="sm" className="mt-3" asChild>
                      <Link href="/dashboard/workspaces/new">Criar workspace</Link>
                    </Button>
                  </td>
                </tr>
              ) : (
                workspaces.map((ws) => (
                  <tr key={ws.id} className="hover:bg-zinc-50/50 transition-colors group">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-100 text-xs font-semibold text-brand-700">
                          {ws.name.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="text-sm font-medium text-zinc-800">{ws.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-sm text-zinc-600">
                        {clientsByWorkspace[ws.id] ?? 0}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant={ws.status === 'active' ? 'active' : 'archived'}
                        dot
                      >
                        {ws.status === 'active' ? 'Ativo' : 'Arquivado'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-sm text-zinc-500">
                      {formatDate(ws.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                        asChild
                      >
                        <Link href={`/dashboard/workspaces/${ws.id}`}>
                          <TrendingUp className="h-3.5 w-3.5" />
                          Abrir
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

function KpiCard({
  label,
  value,
  icon: Icon,
  description,
  highlight = false,
}: {
  label: string
  value: number
  icon: React.ElementType
  description?: string
  highlight?: boolean
}) {
  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">{label}</p>
            <p className={`mt-1.5 text-3xl font-semibold font-mono ${highlight && value > 0 ? 'text-danger-600' : 'text-zinc-900'}`}>
              {value}
            </p>
            {description && (
              <p className="mt-1 text-xs text-zinc-400">{description}</p>
            )}
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100">
            <Icon className="h-4.5 w-4.5 text-zinc-500" />
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
