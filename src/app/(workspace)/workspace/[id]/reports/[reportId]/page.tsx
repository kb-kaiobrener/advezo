import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { ReportMetrics } from '@/lib/reports/generate'
import { ReportContent } from './report-content'
import { ReportActions } from './report-actions'

interface PageProps {
  params: Promise<{ id: string; reportId: string }>
}

export default async function ReportDetailPage({ params }: PageProps) {
  const { id: workspaceId, reportId } = await params
  const supabase = await createClient()

  const [{ data: report }, { data: workspace }] = await Promise.all([
    supabase
      .from('reports')
      .select('id, title, status, period_start, period_end, platforms, client_id, metrics_snapshot, notes, created_at, updated_at, published_at, approved_by')
      .eq('id', reportId)
      .eq('workspace_id', workspaceId)
      .single(),
    supabase.from('workspaces').select('id').eq('id', workspaceId).single(),
  ])

  if (!report || !workspace) notFound()

  const { data: client } = await supabase
    .from('clients')
    .select('id, name')
    .eq('id', report.client_id)
    .single()

  const metrics = report.metrics_snapshot as unknown as ReportMetrics | null

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-start gap-3">
        <Link href={`/workspace/${workspaceId}/reports`} className="mt-1 text-zinc-400 hover:text-zinc-600 transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-semibold text-zinc-900">{report.title}</h1>
          <p className="text-sm text-zinc-500 mt-0.5">{client?.name ?? '—'} · {report.period_start} → {report.period_end}</p>
        </div>
      </div>

      <ReportActions
        reportId={reportId}
        workspaceId={workspaceId}
        status={report.status}
        notes={report.notes}
      />

      {metrics ? (
        <ReportContent
          title={report.title}
          clientName={client?.name ?? '—'}
          periodStart={report.period_start}
          periodEnd={report.period_end}
          platforms={report.platforms ?? []}
          metrics={metrics}
          notes={report.notes}
        />
      ) : (
        <div className="border border-zinc-200 rounded-lg p-12 text-center">
          <p className="text-sm text-zinc-500">Sem dados de métricas para este relatório.</p>
          <p className="text-xs text-zinc-400 mt-1">Use "Regenerar" para buscar dados do período.</p>
        </div>
      )}
    </div>
  )
}
