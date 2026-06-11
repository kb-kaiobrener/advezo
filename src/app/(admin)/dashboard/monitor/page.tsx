import { createClient } from '@/lib/supabase/server'
import type { Metadata } from 'next'
import Link from 'next/link'
import { AlertCircle, Building2, CheckCircle2, TrendingUp } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

export const metadata: Metadata = { title: 'Monitor Global' }

export default async function AdminMonitorPage() {
  const supabase = await createClient()

  const [{ data: workspaces }, { data: alertCounts }] = await Promise.all([
    supabase
      .from('workspaces')
      .select('id, name, status')
      .eq('status', 'active')
      .order('name'),

    // Unacknowledged alerts grouped by workspace
    supabase
      .from('alert_events')
      .select('workspace_id')
      .is('acknowledged_at', null),
  ])

  // Count alerts per workspace
  const alertsByWorkspace: Record<string, number> = {}
  for (const a of alertCounts ?? []) {
    alertsByWorkspace[a.workspace_id] = (alertsByWorkspace[a.workspace_id] ?? 0) + 1
  }

  // Fetch account + spend summaries per workspace
  const { data: accountRows } = await supabase
    .from('ad_accounts')
    .select('workspace_id, status, monthly_spend')
    .neq('status', 'disconnected')

  type WorkspaceSummary = {
    accountCount: number
    errorCount: number
    totalSpend: number
  }

  const summaryByWorkspace: Record<string, WorkspaceSummary> = {}
  for (const a of accountRows ?? []) {
    if (!summaryByWorkspace[a.workspace_id]) {
      summaryByWorkspace[a.workspace_id] = { accountCount: 0, errorCount: 0, totalSpend: 0 }
    }
    summaryByWorkspace[a.workspace_id].accountCount++
    if (a.status === 'error' || a.status === 'expired') summaryByWorkspace[a.workspace_id].errorCount++
    summaryByWorkspace[a.workspace_id].totalSpend += a.monthly_spend ?? 0
  }

  const totalAlerts = (alertCounts ?? []).length
  const totalWorkspaces = workspaces?.length ?? 0
  const workspacesWithAlerts = Object.keys(alertsByWorkspace).length

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-zinc-900">Monitor Global</h1>
        <p className="text-sm text-zinc-500 mt-0.5">Visão de todos os workspaces</p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg border border-zinc-200 bg-white px-4 py-3">
          <p className="text-xs text-zinc-400">Workspaces ativos</p>
          <p className="mt-1 text-xl font-bold text-zinc-900">{totalWorkspaces}</p>
        </div>
        <div className={`rounded-lg border px-4 py-3 bg-white ${workspacesWithAlerts > 0 ? 'border-danger-200' : 'border-zinc-200'}`}>
          <p className="text-xs text-zinc-400">Workspaces com alertas</p>
          <p className={`mt-1 text-xl font-bold ${workspacesWithAlerts > 0 ? 'text-danger-600' : 'text-zinc-900'}`}>{workspacesWithAlerts}</p>
        </div>
        <div className={`rounded-lg border px-4 py-3 bg-white ${totalAlerts > 0 ? 'border-danger-200' : 'border-zinc-200'}`}>
          <p className="text-xs text-zinc-400">Alertas ativos (total)</p>
          <p className={`mt-1 text-xl font-bold ${totalAlerts > 0 ? 'text-danger-600' : 'text-zinc-900'}`}>{totalAlerts}</p>
        </div>
      </div>

      {/* Workspace table */}
      <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-zinc-100 bg-zinc-50/50">
          <p className="text-xs font-medium text-zinc-500 uppercase tracking-wide">Workspaces</p>
        </div>
        <ul className="divide-y divide-zinc-100">
          {(workspaces ?? []).length === 0 ? (
            <li className="px-4 py-12 text-center">
              <Building2 className="mx-auto h-8 w-8 text-zinc-200 mb-2" />
              <p className="text-sm text-zinc-400">Nenhum workspace ativo.</p>
            </li>
          ) : (
            (workspaces ?? []).map(ws => {
              const summary = summaryByWorkspace[ws.id]
              const alerts = alertsByWorkspace[ws.id] ?? 0
              const hasErrors = (summary?.errorCount ?? 0) > 0
              return (
                <li key={ws.id}>
                  <Link
                    href={`/workspace/${ws.id}/monitor`}
                    className="flex items-center justify-between px-4 py-3.5 hover:bg-zinc-50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100">
                        <Building2 className="h-4 w-4 text-zinc-500" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-zinc-900">{ws.name}</p>
                        <p className="text-xs text-zinc-400">
                          {summary?.accountCount ?? 0} conta{(summary?.accountCount ?? 0) !== 1 ? 's' : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-sm font-semibold text-zinc-900">
                          {summary?.totalSpend
                            ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(summary.totalSpend)
                            : '—'}
                        </p>
                        <p className="text-xs text-zinc-400">este mês</p>
                      </div>

                      <div className="flex items-center gap-2">
                        {alerts > 0 && (
                          <span className="flex items-center gap-1 text-xs font-medium text-danger-600">
                            <AlertCircle className="h-3.5 w-3.5" />
                            {alerts}
                          </span>
                        )}
                        {hasErrors ? (
                          <Badge variant="danger">Erro</Badge>
                        ) : alerts > 0 ? (
                          <Badge variant="warning">Alerta</Badge>
                        ) : (
                          <span className="flex items-center gap-1 text-xs text-success-600">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            OK
                          </span>
                        )}
                        <TrendingUp className="h-4 w-4 text-zinc-300" />
                      </div>
                    </div>
                  </Link>
                </li>
              )
            })
          )}
        </ul>
      </div>
    </div>
  )
}
