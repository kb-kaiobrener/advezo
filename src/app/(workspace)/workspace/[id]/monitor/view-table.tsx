'use client'

import { Fragment, useState, useTransition } from 'react'
import { BarChart2, Edit2, ExternalLink, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { deleteAccountViewAction } from '@/lib/actions/account-views'
import type { SavedView } from './view-modal'
import { WeeklyPanel } from './weekly-panel'

interface StatsEntry {
  spend: number
  impressions: number
  clicks: number
  conversions: number
}

interface Account {
  id: string
  platform: string
  external_account_id: string
  account_name: string | null
  status: string
  monthly_spend: number | null
  monthly_budget: number | null
  account_currency: string | null
  client_id: string
}

interface ViewTableProps {
  view: SavedView
  allAccounts: Account[]
  stats30dByAccount: Record<string, StatsEntry>
  clients: { id: string; name: string }[]
  workspaceId: string
  onEdit: (view: SavedView) => void
  onDeleted: () => void
}

const PLATFORM_LABEL: Record<string, string> = { meta: 'Meta', google: 'Google' }
const PLATFORM_VARIANT: Record<string, 'info' | 'default'> = { meta: 'info', google: 'default' }

function fmtCurrency(n: number, currency?: string | null) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: currency ?? 'BRL',
    maximumFractionDigits: 2,
  }).format(n)
}

function fmt(n: number) {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(n)
}

interface AggTotals {
  spend: number
  impressions: number
  clicks: number
  conversions: number
  monthly_budget_sum: number
  monthly_spend_sum: number
}

type ColumnId = 'spend' | 'impressions' | 'clicks' | 'ctr' | 'cpc' | 'cpm' | 'roas' | 'balance'

interface ColDef {
  label: string
  rowValue: (stats: StatsEntry, account: Account) => string
  totalValue: (t: AggTotals) => string
}

const COLUMN_DEFS: Record<ColumnId, ColDef> = {
  spend: {
    label: 'Gasto 30d',
    rowValue: (s, a) => fmtCurrency(s.spend, a.account_currency),
    totalValue: t => fmtCurrency(t.spend),
  },
  impressions: {
    label: 'Impressões',
    rowValue: s => fmt(s.impressions),
    totalValue: t => fmt(t.impressions),
  },
  clicks: {
    label: 'Cliques',
    rowValue: s => fmt(s.clicks),
    totalValue: t => fmt(t.clicks),
  },
  ctr: {
    label: 'CTR',
    rowValue: s => s.impressions > 0 ? `${(s.clicks / s.impressions * 100).toFixed(2)}%` : '—',
    totalValue: t => t.impressions > 0 ? `${(t.clicks / t.impressions * 100).toFixed(2)}%` : '—',
  },
  cpc: {
    label: 'CPC',
    rowValue: s => s.clicks > 0 ? fmtCurrency(s.spend / s.clicks) : '—',
    totalValue: t => t.clicks > 0 ? fmtCurrency(t.spend / t.clicks) : '—',
  },
  cpm: {
    label: 'CPM',
    rowValue: s => s.impressions > 0 ? fmtCurrency(s.spend / s.impressions * 1000) : '—',
    totalValue: t => t.impressions > 0 ? fmtCurrency(t.spend / t.impressions * 1000) : '—',
  },
  roas: {
    label: 'ROAS',
    rowValue: s => s.spend > 0 ? (s.conversions / s.spend).toFixed(3) : '—',
    totalValue: t => t.spend > 0 ? (t.conversions / t.spend).toFixed(3) : '—',
  },
  balance: {
    label: 'Saldo',
    rowValue: (_, a) => fmtCurrency((a.monthly_budget ?? 0) - (a.monthly_spend ?? 0), a.account_currency),
    totalValue: t => fmtCurrency(t.monthly_budget_sum - t.monthly_spend_sum),
  },
}

const EMPTY_STATS: StatsEntry = { spend: 0, impressions: 0, clicks: 0, conversions: 0 }

export function ViewTable({ view, allAccounts, stats30dByAccount, clients, workspaceId, onEdit, onDeleted }: ViewTableProps) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [isPending, startTransition] = useTransition()
  const [expandedAccountId, setExpandedAccountId] = useState<string | null>(null)

  const clientMap = Object.fromEntries(clients.map(c => [c.id, c.name]))
  const activeColumns = view.columns.filter(c => c in COLUMN_DEFS) as ColumnId[]

  // Filter accounts to those in the view
  const viewAccounts = view.account_ids
    .map(id => allAccounts.find(a => a.id === id))
    .filter(Boolean) as Account[]

  const totals = viewAccounts.reduce<AggTotals>(
    (acc, a) => {
      const s = stats30dByAccount[a.id] ?? EMPTY_STATS
      return {
        spend: acc.spend + s.spend,
        impressions: acc.impressions + s.impressions,
        clicks: acc.clicks + s.clicks,
        conversions: acc.conversions + s.conversions,
        monthly_budget_sum: acc.monthly_budget_sum + (a.monthly_budget ?? 0),
        monthly_spend_sum: acc.monthly_spend_sum + (a.monthly_spend ?? 0),
      }
    },
    { spend: 0, impressions: 0, clicks: 0, conversions: 0, monthly_budget_sum: 0, monthly_spend_sum: 0 },
  )

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteAccountViewAction(view.id, workspaceId)
      if (result.error) {
        setDeleteError(result.error)
        setConfirmDelete(false)
      } else {
        onDeleted()
      }
    })
  }

  return (
    <div className="space-y-4">
      {/* View header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-zinc-900">{view.name}</h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            {viewAccounts.length} conta{viewAccounts.length !== 1 ? 's' : ''} · últimos 30 dias
          </p>
        </div>
        <div className="flex items-center gap-2">
          {deleteError && <span className="text-xs text-danger-600">{deleteError}</span>}
          {confirmDelete ? (
            <div className="flex items-center gap-2 rounded-lg border border-danger-200 bg-danger-50 px-3 py-1.5">
              <span className="text-xs text-zinc-700">Excluir &quot;{view.name}&quot;?</span>
              <button
                onClick={handleDelete}
                disabled={isPending}
                className="text-xs font-semibold text-danger-600 hover:text-danger-800 disabled:opacity-50"
              >
                Confirmar
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="text-xs text-zinc-500 hover:text-zinc-700"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={() => onEdit(view)}>
                <Edit2 className="h-3.5 w-3.5" />
                Editar
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmDelete(true)}
                className="text-danger-600 hover:text-danger-700 hover:bg-danger-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Excluir
              </Button>
            </>
          )}
        </div>
      </div>

      {viewAccounts.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white px-6 py-12 text-center">
          <p className="text-sm text-zinc-500">
            Nenhuma das contas desta visualização está disponível.
          </p>
          <p className="text-xs text-zinc-400 mt-1">
            Edite a visualização para selecionar contas ativas.
          </p>
          <Button variant="ghost" size="sm" className="mt-3" onClick={() => onEdit(view)}>
            Editar visualização
          </Button>
        </div>
      ) : (
        <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/50">
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-400 uppercase tracking-wide">
                    Conta
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-400 uppercase tracking-wide">
                    Cliente
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-400 uppercase tracking-wide">
                    Plataforma
                  </th>
                  {activeColumns.map(col => (
                    <th
                      key={col}
                      className="px-4 py-2.5 text-right text-xs font-medium text-zinc-400 uppercase tracking-wide"
                    >
                      {COLUMN_DEFS[col].label}
                    </th>
                  ))}
                  <th className="px-4 py-2.5 w-28 text-right text-xs font-medium text-zinc-400 uppercase tracking-wide">
                    Análise
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-zinc-50">
                {viewAccounts.map(account => {
                  const stats = stats30dByAccount[account.id] ?? EMPTY_STATS
                  const clientName = clientMap[account.client_id] ?? '—'
                  const isExpanded = expandedAccountId === account.id
                  const totalCols = 3 + activeColumns.length + 1

                  return (
                    <Fragment key={account.id}>
                      <tr className={`transition-colors ${isExpanded ? 'bg-zinc-50/60' : 'hover:bg-zinc-50/40'}`}>
                        <td className="px-4 py-3 font-medium text-zinc-800 max-w-48 truncate">
                          {account.account_name ?? account.external_account_id}
                        </td>
                        <td className="px-4 py-3 text-zinc-500 max-w-32 truncate">{clientName}</td>
                        <td className="px-4 py-3">
                          <Badge variant={PLATFORM_VARIANT[account.platform] ?? 'default'}>
                            {PLATFORM_LABEL[account.platform] ?? account.platform}
                          </Badge>
                        </td>
                        {activeColumns.map(col => (
                          <td key={col} className="px-4 py-3 text-right tabular-nums text-zinc-700">
                            {COLUMN_DEFS[col].rowValue(stats, account)}
                          </td>
                        ))}
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() =>
                                setExpandedAccountId(isExpanded ? null : account.id)
                              }
                              title="Análise de 4 semanas"
                              className={`flex items-center gap-1 text-xs font-medium transition-colors ${
                                isExpanded
                                  ? 'text-brand-600'
                                  : 'text-zinc-400 hover:text-zinc-700'
                              }`}
                            >
                              <BarChart2 className="h-3.5 w-3.5" />
                              4 sem.
                            </button>
                            <a
                              href={
                                account.platform === 'meta'
                                  ? `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${account.external_account_id.replace('act_', '')}`
                                  : `https://ads.google.com/aw/overview?ocid=${account.external_account_id}`
                              }
                              target="_blank"
                              rel="noreferrer"
                              className="text-zinc-300 hover:text-brand-500 transition-colors"
                              title="Abrir na plataforma"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr>
                          <td colSpan={totalCols} className="p-0">
                            <WeeklyPanel
                              adAccountId={account.id}
                              accountName={account.account_name}
                              platform={account.platform}
                              workspaceId={workspaceId}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>

              {/* Totals row */}
              <tfoot>
                <tr className="border-t-2 border-zinc-200 bg-zinc-50/80">
                  <td className="px-4 py-3 text-xs font-bold text-zinc-500 uppercase tracking-wide" colSpan={3}>
                    Totais
                  </td>
                  {activeColumns.map(col => (
                    <td key={col} className="px-4 py-3 text-right tabular-nums font-semibold text-zinc-900">
                      {COLUMN_DEFS[col].totalValue(totals)}
                    </td>
                  ))}
                  <td className="px-4 py-3" />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
