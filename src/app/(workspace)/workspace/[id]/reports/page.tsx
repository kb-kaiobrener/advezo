import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Plus, FileText, Calendar, User } from 'lucide-react'

interface PageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<{ status?: string; clientId?: string }>
}

const STATUS_LABELS: Record<string, string> = {
  draft: 'Rascunho',
  in_review: 'Em revisão',
  approved: 'Aprovado',
  published: 'Publicado',
}

const STATUS_VARIANTS: Record<string, 'default' | 'warning' | 'info' | 'active'> = {
  draft: 'default',
  in_review: 'warning',
  approved: 'info',
  published: 'active',
}

export default async function ReportsPage({ params, searchParams }: PageProps) {
  const { id: workspaceId } = await params
  const { status: statusFilter, clientId: clientFilter } = await searchParams

  const supabase = await createClient()

  const [{ data: workspace }, { data: clients }] = await Promise.all([
    supabase.from('workspaces').select('id, name').eq('id', workspaceId).single(),
    supabase.from('clients').select('id, name').eq('workspace_id', workspaceId).eq('status', 'active').order('name'),
  ])

  if (!workspace) notFound()

  let reportQuery = supabase
    .from('reports')
    .select('id, title, status, period_start, period_end, platforms, client_id, created_at, published_at')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })

  if (statusFilter) reportQuery = reportQuery.eq('status', statusFilter as 'draft' | 'in_review' | 'approved' | 'published')
  if (clientFilter) reportQuery = reportQuery.eq('client_id', clientFilter)

  const { data: reports } = await reportQuery

  const clientMap = Object.fromEntries((clients ?? []).map(c => [c.id, c.name]))

  const statusTabs = ['', 'draft', 'in_review', 'approved', 'published']

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900">Relatórios</h1>
          <p className="text-sm text-zinc-500 mt-0.5">Geração e aprovação de relatórios por cliente</p>
        </div>
        <Button asChild>
          <Link href={`/workspace/${workspaceId}/reports/new`}>
            <Plus className="h-4 w-4 mr-1.5" />
            Novo relatório
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {statusTabs.map(s => {
          const active = (statusFilter ?? '') === s
          const href = s
            ? `/workspace/${workspaceId}/reports?status=${s}${clientFilter ? `&clientId=${clientFilter}` : ''}`
            : `/workspace/${workspaceId}/reports${clientFilter ? `?clientId=${clientFilter}` : ''}`
          return (
            <Link
              key={s}
              href={href}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                active
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-300'
              }`}
            >
              {s === '' ? 'Todos' : STATUS_LABELS[s]}
            </Link>
          )
        })}

        {clients && clients.length > 1 && (
          <div className="ml-auto">
            <select
              className="text-xs border border-zinc-200 rounded-md px-2 py-1.5 bg-white text-zinc-700 focus:outline-none focus:ring-1 focus:ring-brand-500"
              defaultValue={clientFilter ?? ''}
              onChange={(e) => {
                const val = e.target.value
                const url = val
                  ? `/workspace/${workspaceId}/reports?clientId=${val}${statusFilter ? `&status=${statusFilter}` : ''}`
                  : `/workspace/${workspaceId}/reports${statusFilter ? `?status=${statusFilter}` : ''}`
                window.location.href = url
              }}
            >
              <option value="">Todos os clientes</option>
              {clients.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* List */}
      {!reports?.length ? (
        <div className="border border-zinc-200 rounded-lg p-12 text-center">
          <FileText className="h-8 w-8 text-zinc-300 mx-auto mb-3" />
          <p className="text-sm text-zinc-500">Nenhum relatório encontrado</p>
          <p className="text-xs text-zinc-400 mt-1">Crie um novo relatório para começar</p>
        </div>
      ) : (
        <div className="border border-zinc-200 rounded-lg overflow-hidden divide-y divide-zinc-100">
          {reports.map(r => (
            <Link
              key={r.id}
              href={`/workspace/${workspaceId}/reports/${r.id}`}
              className="flex items-center gap-4 px-5 py-4 hover:bg-zinc-50 transition-colors group"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-zinc-900 truncate group-hover:text-brand-600 transition-colors">
                    {r.title}
                  </p>
                  <Badge variant={STATUS_VARIANTS[r.status] ?? 'default'}>
                    {STATUS_LABELS[r.status] ?? r.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-3 mt-1">
                  <span className="flex items-center gap-1 text-xs text-zinc-400">
                    <User className="h-3 w-3" />
                    {clientMap[r.client_id] ?? '—'}
                  </span>
                  <span className="flex items-center gap-1 text-xs text-zinc-400">
                    <Calendar className="h-3 w-3" />
                    {r.period_start} → {r.period_end}
                  </span>
                  {r.platforms?.length > 0 && (
                    <span className="text-xs text-zinc-400">
                      {r.platforms.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(', ')}
                    </span>
                  )}
                </div>
              </div>
              <div className="text-xs text-zinc-400 whitespace-nowrap">
                {r.status === 'published' && r.published_at
                  ? `Publicado ${new Date(r.published_at).toLocaleDateString('pt-BR')}`
                  : new Date(r.created_at).toLocaleDateString('pt-BR')}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
