import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { FileText, CheckCircle2, Clock } from 'lucide-react'
import { formatDate } from '@/lib/utils'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Relatórios' }

const STATUS_LABEL: Record<string, string> = {
  draft:     'Rascunho',
  in_review: 'Em revisão',
  approved:  'Aprovado',
  published: 'Publicado',
}

type BadgeVariant = 'default' | 'active' | 'warning' | 'brand' | 'archived'

const STATUS_VARIANT: Record<string, BadgeVariant> = {
  draft:     'archived',
  in_review: 'warning',
  approved:  'brand',
  published: 'active',
}

export default async function AdminReportsPage() {
  const supabase = await createClient()

  const [reportsResult, workspacesResult] = await Promise.all([
    supabase
      .from('reports')
      .select('id, workspace_id, title, period_start, period_end, status, updated_at')
      .order('created_at', { ascending: false }),
    supabase
      .from('workspaces')
      .select('id, name'),
  ])

  const reports = reportsResult.data ?? []
  const workspaces = workspacesResult.data ?? []

  const workspaceMap = Object.fromEntries(workspaces.map((w) => [w.id, w.name]))

  const total     = reports.length
  const published = reports.filter((r) => r.status === 'published').length
  const inReview  = reports.filter((r) => r.status === 'in_review').length

  return (
    <div className="p-6 space-y-6">
      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">Total de Relatórios</p>
                <p className="mt-1.5 text-3xl font-semibold font-mono text-zinc-900">{total}</p>
                <p className="mt-1 text-xs text-zinc-400">em todos os workspaces</p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100">
                <FileText className="h-4 w-4 text-zinc-500" />
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">Publicados</p>
                <p className="mt-1.5 text-3xl font-semibold font-mono text-zinc-900">{published}</p>
                <p className="mt-1 text-xs text-zinc-400">enviados aos clientes</p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100">
                <CheckCircle2 className="h-4 w-4 text-zinc-500" />
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">Em Revisão</p>
                <p className={`mt-1.5 text-3xl font-semibold font-mono ${inReview > 0 ? 'text-warning-600' : 'text-zinc-900'}`}>
                  {inReview}
                </p>
                <p className="mt-1 text-xs text-zinc-400">aguardando aprovação</p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100">
                <Clock className="h-4 w-4 text-zinc-500" />
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle>Todos os Relatórios</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50/50">
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Relatório
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Workspace
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Período
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Status
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Atualizado
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {reports.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <FileText className="mx-auto h-10 w-10 text-zinc-200 mb-2" />
                    <p className="text-sm font-medium text-zinc-500">Nenhum relatório criado ainda.</p>
                    <p className="text-xs text-zinc-400 mt-1">
                      Os relatórios aparecerão aqui quando forem gerados nos workspaces.
                    </p>
                  </td>
                </tr>
              ) : (
                reports.map((report) => (
                  <tr key={report.id} className="hover:bg-zinc-50/50 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="text-sm font-medium text-zinc-800 max-w-xs truncate">{report.title}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-100 text-xs font-bold text-brand-700">
                          {(workspaceMap[report.workspace_id] ?? '?').slice(0, 2).toUpperCase()}
                        </span>
                        <span className="text-sm text-zinc-600">
                          {workspaceMap[report.workspace_id] ?? '—'}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-sm text-zinc-500">
                        {formatDate(report.period_start)} – {formatDate(report.period_end)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={STATUS_VARIANT[report.status] ?? 'default'} dot>
                        {STATUS_LABEL[report.status] ?? report.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-sm text-zinc-500">
                      {formatDate(report.updated_at)}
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
