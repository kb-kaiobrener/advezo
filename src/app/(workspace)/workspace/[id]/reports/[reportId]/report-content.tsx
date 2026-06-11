import { Badge } from '@/components/ui/badge'
import type { ReportMetrics } from '@/lib/reports/generate'

interface ReportContentProps {
  title: string
  clientName: string
  periodStart: string
  periodEnd: string
  platforms: string[]
  metrics: ReportMetrics
  notes?: string | null
}

function fmt(n: number): string {
  return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
}
function fmtInt(n: number): string {
  return new Intl.NumberFormat('pt-BR').format(Math.round(n))
}
function fmtCurrency(n: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n)
}
function fmtPct(n: number): string {
  return `${fmt(n)}%`
}

const PLATFORM_LABELS: Record<string, string> = { meta: 'Meta Ads', google: 'Google Ads' }
const STATUS_LABELS: Record<string, { label: string; variant: 'active' | 'warning' | 'default' | 'archived' }> = {
  active: { label: 'Ativa', variant: 'active' },
  paused: { label: 'Pausada', variant: 'warning' },
  archived: { label: 'Arquivada', variant: 'archived' },
  deleted: { label: 'Deletada', variant: 'archived' },
  unknown: { label: 'Desconhecido', variant: 'default' },
}

export function ReportContent({
  title,
  clientName,
  periodStart,
  periodEnd,
  platforms,
  metrics,
  notes,
}: ReportContentProps) {
  const { summary, byPlatform, campaigns } = metrics

  return (
    <div className="space-y-8 font-sans text-zinc-900">
      {/* Header */}
      <div className="border-b border-zinc-200 pb-6">
        <h2 className="text-2xl font-bold">{title}</h2>
        <div className="flex flex-wrap gap-4 mt-2 text-sm text-zinc-500">
          <span>Cliente: <strong className="text-zinc-700">{clientName}</strong></span>
          <span>Período: <strong className="text-zinc-700">{periodStart} → {periodEnd}</strong></span>
          {platforms.length > 0 && (
            <span>Plataformas: <strong className="text-zinc-700">{platforms.map(p => PLATFORM_LABELS[p] ?? p).join(', ')}</strong></span>
          )}
        </div>
      </div>

      {/* Summary KPIs */}
      <div>
        <h3 className="text-base font-semibold text-zinc-800 mb-3">Resumo do período</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Gasto total', value: fmtCurrency(summary.spend) },
            { label: 'Impressões', value: fmtInt(summary.impressions) },
            { label: 'Cliques', value: fmtInt(summary.clicks) },
            { label: 'Conversões', value: fmtInt(summary.conversions) },
            { label: 'CTR médio', value: fmtPct(summary.ctr) },
            { label: 'CPC médio', value: fmtCurrency(summary.cpc) },
          ].map(kpi => (
            <div key={kpi.label} className="bg-zinc-50 border border-zinc-200 rounded-lg p-3">
              <p className="text-xs text-zinc-400">{kpi.label}</p>
              <p className="text-base font-semibold text-zinc-900 mt-0.5">{kpi.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* By Platform */}
      {Object.keys(byPlatform).length > 0 && (
        <div>
          <h3 className="text-base font-semibold text-zinc-800 mb-3">Por plataforma</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {Object.entries(byPlatform).map(([platform, p]) => {
              if (!p) return null
              return (
                <div key={platform} className="border border-zinc-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm font-semibold text-zinc-800">
                      {PLATFORM_LABELS[platform] ?? platform}
                    </p>
                    <span className="text-xs text-zinc-400">{p.accountCount} conta{p.accountCount !== 1 ? 's' : ''}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <p className="text-xs text-zinc-400">Gasto</p>
                      <p className="font-medium">{fmtCurrency(p.spend)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400">Impressões</p>
                      <p className="font-medium">{fmtInt(p.impressions)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400">Cliques</p>
                      <p className="font-medium">{fmtInt(p.clicks)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400">CTR</p>
                      <p className="font-medium">{fmtPct(p.ctr)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400">Conversões</p>
                      <p className="font-medium">{fmtInt(p.conversions)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400">CPC</p>
                      <p className="font-medium">{fmtCurrency(p.cpc)}</p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Campaign table */}
      {campaigns.length > 0 && (
        <div>
          <h3 className="text-base font-semibold text-zinc-800 mb-3">Campanhas ({campaigns.length})</h3>
          <div className="border border-zinc-200 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200">
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">Campanha</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">Plataforma</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">Status</th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium text-zinc-500">Gasto</th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium text-zinc-500">Impressões</th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium text-zinc-500">Cliques</th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium text-zinc-500">CTR</th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium text-zinc-500">CPC</th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium text-zinc-500">Conversões</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {campaigns.map(c => {
                  const st = STATUS_LABELS[c.status] ?? { label: c.status, variant: 'default' as const }
                  return (
                    <tr key={c.id} className="hover:bg-zinc-50">
                      <td className="px-4 py-2.5 text-zinc-800 font-medium max-w-[200px] truncate">{c.name}</td>
                      <td className="px-4 py-2.5 text-zinc-500 capitalize">{PLATFORM_LABELS[c.platform] ?? c.platform}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right text-zinc-700">{fmtCurrency(c.spend)}</td>
                      <td className="px-4 py-2.5 text-right text-zinc-500">{fmtInt(c.impressions)}</td>
                      <td className="px-4 py-2.5 text-right text-zinc-500">{fmtInt(c.clicks)}</td>
                      <td className="px-4 py-2.5 text-right text-zinc-500">{fmtPct(c.ctr)}</td>
                      <td className="px-4 py-2.5 text-right text-zinc-500">{fmtCurrency(c.cpc)}</td>
                      <td className="px-4 py-2.5 text-right text-zinc-500">{fmtInt(c.conversions)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Notes */}
      {notes && (
        <div>
          <h3 className="text-base font-semibold text-zinc-800 mb-2">Observações do gestor</h3>
          <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-4 text-sm text-zinc-700 whitespace-pre-wrap">
            {notes}
          </div>
        </div>
      )}
    </div>
  )
}
