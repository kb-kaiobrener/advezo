import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { ArrowLeft, Download, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import type { ReportMetrics } from '@/lib/reports/generate'
import type { Metadata } from 'next'

interface PageProps {
  params: Promise<{ reportId: string }>
}

export const metadata: Metadata = { title: 'Relatório — Advezo' }

const PLATFORM_LABELS: Record<string, string> = { meta: 'Meta Ads', google: 'Google Ads' }
const PLATFORM_COLORS: Record<string, string> = { meta: 'bg-blue-500', google: 'bg-brand-500' }

function fmtCurrency(n: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n)
}
function fmtInt(n: number) {
  return new Intl.NumberFormat('pt-BR').format(Math.round(n))
}
function fmtPct(n: number) {
  return `${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
}

const STATUS_PT: Record<string, { label: string; variant: 'active' | 'warning' | 'default' | 'archived' }> = {
  active:   { label: 'Ativa',        variant: 'active' },
  paused:   { label: 'Pausada',      variant: 'warning' },
  archived: { label: 'Arquivada',    variant: 'archived' },
  deleted:  { label: 'Removida',     variant: 'archived' },
  unknown:  { label: 'Desconhecido', variant: 'default' },
}

export default async function ClientReportDetailPage({ params }: PageProps) {
  const { reportId } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: clientRecord } = await supabase
    .from('clients')
    .select('id, name')
    .eq('auth_user_id', user.id)
    .single()

  if (!clientRecord) redirect('/client/reports')

  const { data: report } = await supabase
    .from('reports')
    .select('id, title, status, period_start, period_end, platforms, metrics_snapshot, notes, published_at')
    .eq('id', reportId)
    .eq('client_id', clientRecord.id)
    .eq('status', 'published')
    .single()

  if (!report) notFound()

  const metrics = report.metrics_snapshot as unknown as ReportMetrics | null
  const platforms = (report.platforms ?? []) as string[]

  if (!metrics) {
    return (
      <div className="p-6">
        <div className="max-w-3xl mx-auto rounded-xl border border-zinc-200 bg-white p-8 text-center">
          <p className="text-sm text-zinc-500">Relatório sem dados disponíveis.</p>
        </div>
      </div>
    )
  }

  const { summary, byPlatform, campaigns } = metrics
  const totalSpend = summary.spend

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      {/* Back + header */}
      <div className="flex items-start gap-3">
        <Link href="/client/reports" className="mt-1 text-zinc-400 hover:text-zinc-600 transition-colors shrink-0">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-semibold text-zinc-900">{report.title}</h1>
          <div className="flex flex-wrap items-center gap-3 mt-1 text-sm text-zinc-500">
            <span>{report.period_start} → {report.period_end}</span>
            {platforms.length > 0 && (
              <span>{platforms.map(p => PLATFORM_LABELS[p] ?? p).join(' · ')}</span>
            )}
            {report.published_at && (
              <span>Publicado em {new Date(report.published_at).toLocaleDateString('pt-BR')}</span>
            )}
          </div>
        </div>
        <Button variant="secondary" asChild className="shrink-0">
          <a href={`/api/reports/${reportId}/pdf`} target="_blank" rel="noreferrer">
            <Download className="h-4 w-4 mr-1.5" />
            Baixar PDF
          </a>
        </Button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total investido', value: fmtCurrency(summary.spend), highlight: true },
          { label: 'Impressões', value: fmtInt(summary.impressions), highlight: false },
          { label: 'Cliques', value: fmtInt(summary.clicks), highlight: false },
          { label: 'Conversões', value: fmtInt(summary.conversions), highlight: false },
          { label: 'CTR médio', value: fmtPct(summary.ctr), highlight: false },
          { label: 'CPC médio', value: fmtCurrency(summary.cpc), highlight: false },
        ].map(kpi => (
          <div
            key={kpi.label}
            className={`rounded-xl border p-4 ${kpi.highlight ? 'border-brand-200 bg-brand-50' : 'border-zinc-200 bg-white'}`}
          >
            <p className={`text-xs ${kpi.highlight ? 'text-brand-500' : 'text-zinc-400'}`}>{kpi.label}</p>
            <p className={`text-lg font-bold mt-1 ${kpi.highlight ? 'text-brand-700' : 'text-zinc-900'}`}>{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Platform breakdown with spend bars */}
      {Object.keys(byPlatform).length > 0 && (
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-zinc-800 mb-4">Investimento por plataforma</h2>
          <div className="space-y-4">
            {Object.entries(byPlatform).map(([platform, p]) => {
              if (!p) return null
              const pct = totalSpend > 0 ? (p.spend / totalSpend) * 100 : 0
              const barColor = PLATFORM_COLORS[platform] ?? 'bg-zinc-400'
              return (
                <div key={platform}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm font-medium text-zinc-700">{PLATFORM_LABELS[platform] ?? platform}</span>
                    <div className="flex items-center gap-3 text-xs text-zinc-500">
                      <span>{fmtCurrency(p.spend)}</span>
                      <span className="text-zinc-300">·</span>
                      <span>{fmtInt(p.clicks)} cliques</span>
                      <span className="text-zinc-300">·</span>
                      <span>CTR {fmtPct(p.ctr)}</span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-zinc-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor} transition-all`}
                      style={{ width: `${Math.max(pct, 2)}%` }}
                    />
                  </div>
                  <p className="text-right text-xs text-zinc-400 mt-0.5">{Math.round(pct)}% do total</p>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Campaign table */}
      {campaigns.length > 0 && (
        <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-800">Campanhas</h2>
            <span className="text-xs text-zinc-400">{campaigns.length} campanha{campaigns.length !== 1 ? 's' : ''}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-100">
                  <th className="px-5 py-3 text-left text-xs font-medium text-zinc-400">Campanha</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-400">Plataforma</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-400">Status</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-400">Investimento</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-400">Cliques</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-400">CTR</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-400">CPC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50">
                {campaigns.map(c => {
                  const st = STATUS_PT[c.status] ?? { label: c.status, variant: 'default' as const }
                  return (
                    <tr key={c.id} className="hover:bg-zinc-50/60 transition-colors">
                      <td className="px-5 py-3 font-medium text-zinc-800 max-w-[220px] truncate">{c.name}</td>
                      <td className="px-4 py-3 text-zinc-500">{PLATFORM_LABELS[c.platform] ?? c.platform}</td>
                      <td className="px-4 py-3">
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-zinc-700">{fmtCurrency(c.spend)}</td>
                      <td className="px-4 py-3 text-right text-zinc-500">{fmtInt(c.clicks)}</td>
                      <td className="px-4 py-3 text-right text-zinc-500">{fmtPct(c.ctr)}</td>
                      <td className="px-4 py-3 text-right text-zinc-500">{fmtCurrency(c.cpc)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Gestor notes */}
      {report.notes && (
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="h-4 w-4 text-brand-500" />
            <h2 className="text-sm font-semibold text-zinc-800">Observações do gestor</h2>
          </div>
          <p className="text-sm text-zinc-600 whitespace-pre-wrap leading-relaxed">{report.notes}</p>
        </div>
      )}
    </div>
  )
}
