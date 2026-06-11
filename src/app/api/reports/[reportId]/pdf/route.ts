import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { renderToBuffer } from '@react-pdf/renderer'
import { ReportPDF } from '@/lib/reports/pdf'
import type { ReportMetrics } from '@/lib/reports/generate'

export const dynamic = 'force-dynamic'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ reportId: string }> },
) {
  const { reportId } = await params
  const supabase = await createClient()

  const { data: report } = await supabase
    .from('reports')
    .select('id, title, status, period_start, period_end, platforms, client_id, metrics_snapshot, notes')
    .eq('id', reportId)
    .single()

  if (!report) return NextResponse.json({ error: 'Relatório não encontrado' }, { status: 404 })

  const { data: client } = await supabase
    .from('clients')
    .select('name')
    .eq('id', report.client_id)
    .single()

  const metrics = report.metrics_snapshot as unknown as ReportMetrics | null
  if (!metrics) return NextResponse.json({ error: 'Relatório sem dados de métricas' }, { status: 422 })

  const pdfBuffer = await renderToBuffer(
    ReportPDF({
      title: report.title,
      clientName: client?.name ?? '—',
      periodStart: report.period_start,
      periodEnd: report.period_end,
      platforms: report.platforms ?? [],
      metrics,
      notes: report.notes ?? undefined,
    }),
  )

  const filename = `relatorio-${reportId.slice(0, 8)}.pdf`

  return new Response(new Uint8Array(pdfBuffer), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
