'use client'

import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { BarChart2, ChevronDown, ChevronRight } from 'lucide-react'

type Campaign = {
  id: string
  ad_account_id: string
  platform: 'meta' | 'google'
  external_id: string
  name: string
  status: string
  daily_budget: number | null
  lifetime_budget: number | null
  start_date: string | null
  end_date: string | null
  last_synced_at: string | null
}

type AdAccount = {
  id: string
  platform: 'meta' | 'google'
  account_name: string | null
  external_account_id: string
}

type AggStats = {
  spend: number
  impressions: number
  clicks: number
  conversions: number
}

interface CampaignsSectionProps {
  campaigns: Campaign[]
  statsByCampaignId: Record<string, AggStats>
  adAccounts: AdAccount[]
}

const STATUS_LABELS: Record<string, string> = {
  active: 'Ativa',
  paused: 'Pausada',
  archived: 'Arquivada',
  deleted: 'Removida',
  unknown: 'Desconhecido',
}

const STATUS_VARIANT: Record<string, 'active' | 'warning' | 'archived' | 'danger' | 'default'> = {
  active: 'active',
  paused: 'warning',
  archived: 'archived',
  deleted: 'danger',
  unknown: 'default',
}

const PLATFORM_LABEL: Record<string, string> = { meta: 'Meta', google: 'Google' }

function fmt(n: number, decimals = 0) {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: decimals }).format(n)
}

function fmtCurrency(n: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(n)
}

function derivedMetrics(s: AggStats) {
  const ctr = s.impressions > 0 ? (s.clicks / s.impressions) * 100 : 0
  const cpc = s.clicks > 0 ? s.spend / s.clicks : 0
  return { ctr, cpc }
}

type GroupedCampaigns = {
  account: AdAccount
  campaigns: Campaign[]
}

export function CampaignsSection({ campaigns, statsByCampaignId, adAccounts }: CampaignsSectionProps) {
  const [expandedAccounts, setExpandedAccounts] = useState<Record<string, boolean>>({})

  if (campaigns.length === 0) return null

  // Group campaigns by ad_account_id
  const accountMap = Object.fromEntries(adAccounts.map(a => [a.id, a]))
  const grouped: GroupedCampaigns[] = adAccounts
    .map(account => ({
      account,
      campaigns: campaigns.filter(c => c.ad_account_id === account.id),
    }))
    .filter(g => g.campaigns.length > 0)

  function toggleAccount(accountId: string) {
    setExpandedAccounts(prev => ({ ...prev, [accountId]: !prev[accountId] }))
  }

  const totalSpend = campaigns.reduce((sum, c) => sum + (statsByCampaignId[c.id]?.spend ?? 0), 0)
  const totalImpressions = campaigns.reduce((sum, c) => sum + (statsByCampaignId[c.id]?.impressions ?? 0), 0)
  const totalClicks = campaigns.reduce((sum, c) => sum + (statsByCampaignId[c.id]?.clicks ?? 0), 0)
  const overallCtr = totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0
  const overallCpc = totalClicks > 0 ? totalSpend / totalClicks : 0
  const activeCampaigns = campaigns.filter(c => c.status === 'active').length
  const pausedCampaigns = campaigns.filter(c => c.status === 'paused').length

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <BarChart2 className="h-4 w-4 text-zinc-400" />
        <h2 className="text-base font-semibold text-zinc-900">Campanhas</h2>
        <span className="text-xs text-zinc-400">(últimos 30 dias)</span>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Gasto total', value: fmtCurrency(totalSpend) },
          { label: 'Impressões', value: fmt(totalImpressions) },
          { label: 'Cliques', value: fmt(totalClicks) },
          { label: 'CTR médio', value: `${overallCtr.toFixed(2)}%` },
        ].map(kpi => (
          <div key={kpi.label} className="rounded-lg border border-zinc-200 bg-white px-4 py-3">
            <p className="text-xs text-zinc-400">{kpi.label}</p>
            <p className="mt-1 text-lg font-semibold text-zinc-900">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Sub-stats row */}
      <div className="flex items-center gap-4 text-xs text-zinc-500 px-1">
        <span>
          <span className="font-medium text-zinc-700">{activeCampaigns}</span> ativas
        </span>
        <span>
          <span className="font-medium text-zinc-700">{pausedCampaigns}</span> pausadas
        </span>
        <span>
          CPC médio: <span className="font-medium text-zinc-700">{fmtCurrency(overallCpc)}</span>
        </span>
      </div>

      {/* Per-account campaign tables */}
      {grouped.map(({ account, campaigns: accountCampaigns }) => {
        const isExpanded = expandedAccounts[account.id] ?? true
        const accountSpend = accountCampaigns.reduce((s, c) => s + (statsByCampaignId[c.id]?.spend ?? 0), 0)

        return (
          <div key={account.id} className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
            {/* Account header row — clickable to collapse */}
            <button
              className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-zinc-50/60 transition-colors border-b border-zinc-100"
              onClick={() => toggleAccount(account.id)}
            >
              <div className="flex items-center gap-2 text-sm font-medium text-zinc-800">
                {isExpanded
                  ? <ChevronDown className="h-4 w-4 text-zinc-400" />
                  : <ChevronRight className="h-4 w-4 text-zinc-400" />}
                <Badge variant="info">{PLATFORM_LABEL[account.platform]}</Badge>
                {account.account_name ?? account.external_account_id}
                <span className="text-xs text-zinc-400 font-normal ml-1">
                  ({accountCampaigns.length} campanha{accountCampaigns.length !== 1 ? 's' : ''})
                </span>
              </div>
              <span className="text-sm font-semibold text-zinc-700">{fmtCurrency(accountSpend)}</span>
            </button>

            {/* Campaign rows */}
            {isExpanded && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-zinc-50/50 border-b border-zinc-100">
                      <th className="px-4 py-2 text-left text-xs font-medium text-zinc-400 uppercase tracking-wide">Campanha</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-zinc-400 uppercase tracking-wide">Status</th>
                      <th className="px-4 py-2 text-right text-xs font-medium text-zinc-400 uppercase tracking-wide">Gasto 30d</th>
                      <th className="px-4 py-2 text-right text-xs font-medium text-zinc-400 uppercase tracking-wide">Impressões</th>
                      <th className="px-4 py-2 text-right text-xs font-medium text-zinc-400 uppercase tracking-wide">Cliques</th>
                      <th className="px-4 py-2 text-right text-xs font-medium text-zinc-400 uppercase tracking-wide">CTR</th>
                      <th className="px-4 py-2 text-right text-xs font-medium text-zinc-400 uppercase tracking-wide">CPC</th>
                      <th className="px-4 py-2 text-right text-xs font-medium text-zinc-400 uppercase tracking-wide">Orçamento/dia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-50">
                    {accountCampaigns.map(campaign => {
                      const s = statsByCampaignId[campaign.id] ?? { spend: 0, impressions: 0, clicks: 0, conversions: 0 }
                      const { ctr, cpc } = derivedMetrics(s)
                      const variant = STATUS_VARIANT[campaign.status] ?? 'default'
                      return (
                        <tr key={campaign.id} className="hover:bg-zinc-50/40">
                          <td className="px-4 py-2.5 font-medium text-zinc-800 max-w-56 truncate">{campaign.name}</td>
                          <td className="px-4 py-2.5">
                            <Badge variant={variant}>{STATUS_LABELS[campaign.status] ?? campaign.status}</Badge>
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-zinc-700">{fmtCurrency(s.spend)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-zinc-500">{fmt(s.impressions)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-zinc-500">{fmt(s.clicks)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-zinc-500">{ctr.toFixed(2)}%</td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-zinc-500">{s.clicks > 0 ? fmtCurrency(cpc) : '—'}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-zinc-500">
                            {campaign.daily_budget ? fmtCurrency(campaign.daily_budget) : '—'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
