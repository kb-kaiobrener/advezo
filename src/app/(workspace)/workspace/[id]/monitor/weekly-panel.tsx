'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import type { WeeklyStats } from '@/lib/ads/insights'

interface WeeklyPanelProps {
  adAccountId: string
  accountName: string | null
  platform: string
  workspaceId: string
}

const fmtBrl = (n: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 }).format(n)

const fmtNum = (n: number) =>
  new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(Math.round(n))

function pctChange(curr: number, prev: number): number | null {
  if (prev === 0) return null
  return ((curr - prev) / prev) * 100
}

function MetricRow({
  label,
  value,
  change,
  lowerIsBetter = false,
  neutral = false,
}: {
  label: string
  value: string
  change: number | null
  lowerIsBetter?: boolean
  neutral?: boolean
}) {
  const isPositive = change !== null && change > 0
  const isGood = lowerIsBetter ? !isPositive : isPositive
  const changeClass =
    change === null || change === 0 || neutral
      ? 'text-zinc-400'
      : isGood
      ? 'text-success-600'
      : 'text-danger-600'

  return (
    <div className="flex items-center justify-between py-1.5 border-b border-zinc-50 last:border-0">
      <span className="text-[11px] text-zinc-400 shrink-0">{label}</span>
      <div className="flex flex-col items-end min-w-0">
        <span className="text-xs font-semibold text-zinc-800 tabular-nums">{value}</span>
        {change !== null && (
          <span className={`text-[10px] font-medium tabular-nums leading-tight ${changeClass}`}>
            {isPositive ? '+' : ''}
            {change.toFixed(1)}%
          </span>
        )}
      </div>
    </div>
  )
}

function WeekBlock({ week, prev }: { week: WeeklyStats; prev: WeeklyStats | null }) {
  const isRef = week.weekIndex === 0

  return (
    <div className={`rounded-lg border px-3 py-2.5 bg-white ${isRef ? 'border-zinc-200' : 'border-zinc-100'}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <p className="text-[10px] font-medium text-zinc-500 truncate">{week.label}</p>
        {isRef && (
          <span className="ml-1 shrink-0 rounded-full bg-zinc-100 px-1.5 py-0.5 text-[9px] font-semibold text-zinc-500 uppercase tracking-wide">
            REF
          </span>
        )}
      </div>

      {/* Metrics */}
      <MetricRow
        label="Gasto"
        value={fmtBrl(week.spend)}
        change={prev ? pctChange(week.spend, prev.spend) : null}
        neutral
      />
      <MetricRow
        label="Impressões"
        value={fmtNum(week.impressions)}
        change={prev ? pctChange(week.impressions, prev.impressions) : null}
      />
      <MetricRow
        label="CPC"
        value={week.cpc > 0 ? fmtBrl(week.cpc) : '—'}
        change={prev && prev.cpc > 0 ? pctChange(week.cpc, prev.cpc) : null}
        lowerIsBetter
      />
      <MetricRow
        label="CPM"
        value={week.cpm > 0 ? fmtBrl(week.cpm) : '—'}
        change={prev && prev.cpm > 0 ? pctChange(week.cpm, prev.cpm) : null}
        lowerIsBetter
      />
    </div>
  )
}

export function WeeklyPanel({ adAccountId, accountName, platform, workspaceId }: WeeklyPanelProps) {
  const [weeks, setWeeks] = useState<WeeklyStats[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    fetch('/api/insights/weekly', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adAccountId, workspaceId }),
    })
      .then(r => r.json())
      .then((d: { weeks?: WeeklyStats[]; error?: string }) => {
        if (cancelled) return
        if (d.error) throw new Error(d.error)
        setWeeks(d.weeks ?? [])
      })
      .catch((e: Error) => {
        if (cancelled) return
        setError(e.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [adAccountId, workspaceId])

  const platformLabel = platform === 'meta' ? 'Meta Ads' : 'Google Ads'

  return (
    <div className="bg-zinc-50/50 border-t border-zinc-100 px-4 py-3">
      {/* Panel header */}
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xs font-semibold text-zinc-600">Análise 4 semanas</span>
        {accountName && (
          <span className="text-xs text-zinc-400">· {accountName}</span>
        )}
        <span className="text-[10px] text-zinc-300">via {platformLabel} API</span>
      </div>

      {loading && (
        <div className="flex items-center gap-2 py-3 text-zinc-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span className="text-xs">Buscando dados em tempo real…</span>
        </div>
      )}

      {error && !loading && (
        <div className="rounded-md border border-danger-100 bg-danger-50 px-3 py-2 text-xs text-danger-600">
          {error}
        </div>
      )}

      {weeks && !loading && (
        <>
          {weeks.every(w => w.spend === 0 && w.impressions === 0) ? (
            <p className="text-xs text-zinc-400 py-1">
              Nenhum dado encontrado nos últimos 28 dias para esta conta.
            </p>
          ) : (
            <div className="grid grid-cols-4 gap-3">
              {weeks.map((week, i) => (
                <WeekBlock key={week.weekIndex} week={week} prev={i > 0 ? weeks[i - 1] : null} />
              ))}
            </div>
          )}
          <p className="text-[10px] text-zinc-300 mt-2">
            Gasto neutro (contexto-dependente) · Impressões: verde=alta · CPC/CPM: verde=queda
          </p>
        </>
      )}
    </div>
  )
}
