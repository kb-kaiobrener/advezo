'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AlertCircle, Banknote, Bell, BellOff, CheckCircle2, ChevronDown, ChevronUp, Clock, LayoutGrid, Loader2, Plus, RefreshCw, Settings, TrendingUp, Wifi, WifiOff, X } from 'lucide-react'
import type { BalanceResult } from '@/lib/ads/balance'
import Link from 'next/link'
import * as Dialog from '@radix-ui/react-dialog'
import { ERROR_TYPE_ACTIONS, type SyncErrorType } from '@/lib/ads/types'
import { acknowledgeAlertAction, acknowledgeAllAlertsAction, saveAlertConfigAction } from '@/lib/actions/alerts'
import { useActionState } from 'react'
import { ViewModal, type SavedView } from './view-modal'
import { ViewTable } from './view-table'

type Account = {
  id: string
  platform: 'meta' | 'google'
  external_account_id: string
  account_name: string | null
  status: string
  monthly_spend: number | null
  monthly_budget: number | null
  account_currency: string | null
  last_synced_at: string | null
  last_error: string | null
  last_error_type: string | null
  token_expires_at: string | null
  client_id: string
}

type AlertEvent = {
  id: string
  ad_account_id: string
  type: string
  payload: unknown
  created_at: string
  acknowledged_at: string | null
}

type AlertConfig = {
  spend_pct_thresholds: number[]
  inactive_days_threshold: number
  enabled: boolean
}

interface StatsEntry {
  spend: number
  impressions: number
  clicks: number
  conversions: number
}

interface MonitorClientProps {
  accounts: Account[]
  clients: { id: string; name: string }[]
  alertEvents: AlertEvent[]
  configMap: Record<string, AlertConfig>
  dailyAvgByAccount: Record<string, number>
  daysRemaining: number
  workspaceId: string
  savedViews: SavedView[]
  stats30dByAccount: Record<string, StatsEntry>
}

const PLATFORM_LABELS: Record<string, string> = { meta: 'Meta', google: 'Google' }

function getPayload(p: unknown): Record<string, unknown> {
  return (p && typeof p === 'object' && !Array.isArray(p)) ? (p as Record<string, unknown>) : {}
}

const ALERT_LABELS: Record<string, (payload: unknown) => string> = {
  spend_threshold: (p) => { const d = getPayload(p); return `Gasto atingiu ${d.threshold_pct}% do orçamento (${d.current_pct}% atual)` },
  inactive: (p) => { const d = getPayload(p); return `Sem gasto nos últimos ${d.inactive_days ?? 7} dias` },
  token_expiring: (p) => { const d = getPayload(p); return `Token expira em ${d.days_remaining ?? '?'} dia(s)` },
  error: () => 'Erro de sincronização',
}

const ALERT_TYPE_VARIANT: Record<string, 'danger' | 'warning' | 'default'> = {
  spend_threshold: 'danger',
  inactive: 'warning',
  token_expiring: 'warning',
  error: 'danger',
}

function fmtCurrency(amount: number | null, currency?: string | null) {
  if (amount === null || amount === undefined) return '—'
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: currency ?? 'BRL', maximumFractionDigits: 0 }).format(amount)
}

function fmtRelative(isoStr: string | null) {
  if (!isoStr) return 'Nunca'
  const diff = Date.now() - new Date(isoStr).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'Agora'
  if (mins < 60) return `${mins}min atrás`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h atrás`
  return `${Math.floor(hrs / 24)}d atrás`
}

function consumptionColor(pct: number) {
  if (pct >= 90) return 'bg-danger-500'
  if (pct >= 70) return 'bg-warning-500'
  return 'bg-success-500'
}

function statusIcon(status: string) {
  if (status === 'active') return <CheckCircle2 className="h-4 w-4 text-success-500" />
  if (status === 'expired') return <Clock className="h-4 w-4 text-warning-500" />
  if (status === 'error') return <AlertCircle className="h-4 w-4 text-danger-500" />
  return <WifiOff className="h-4 w-4 text-zinc-400" />
}

// ── Alert Config Dialog ─────────────────────────────────────────────────────

const THRESHOLD_OPTIONS = [50, 70, 80, 90, 100]

function AlertConfigDialog({
  account,
  config,
  workspaceId,
}: {
  account: Account
  config: AlertConfig | undefined
  workspaceId: string
}) {
  const [open, setOpen] = useState(false)
  const [state, formAction] = useActionState(saveAlertConfigAction, null)
  const [selectedThresholds, setSelectedThresholds] = useState<number[]>(
    config?.spend_pct_thresholds ?? [80, 90, 100]
  )
  const [inactiveDays, setInactiveDays] = useState(config?.inactive_days_threshold ?? 7)
  const [enabled, setEnabled] = useState(config?.enabled ?? true)

  function toggleThreshold(t: number) {
    setSelectedThresholds(prev =>
      prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t].sort((a, b) => a - b)
    )
  }

  if (state?.success && open) setOpen(false)

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          title="Configurar alertas"
          onClick={e => e.preventDefault()}
          className="p-1 rounded text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
        >
          <Settings className="h-3.5 w-3.5" />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <Dialog.Title className="text-sm font-semibold text-zinc-900">
              Alertas — {account.account_name ?? account.external_account_id}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button className="text-zinc-400 hover:text-zinc-700"><X className="h-4 w-4" /></button>
            </Dialog.Close>
          </div>

          <form action={formAction} className="space-y-5">
            <input type="hidden" name="adAccountId" value={account.id} />
            <input type="hidden" name="workspaceId" value={workspaceId} />
            <input type="hidden" name="enabled" value={String(enabled)} />

            {/* Enabled toggle */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-zinc-700">Alertas ativos</span>
              <button
                type="button"
                onClick={() => setEnabled(v => !v)}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${enabled ? 'bg-brand-600' : 'bg-zinc-200'}`}
              >
                <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-4.5' : 'translate-x-0.5'}`} />
              </button>
            </div>

            {/* Spend thresholds */}
            <div>
              <p className="text-xs font-medium text-zinc-600 mb-2">Alertar quando gasto atingir:</p>
              <div className="flex flex-wrap gap-2">
                {THRESHOLD_OPTIONS.map(t => (
                  <label key={t} className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      name="thresholds"
                      value={t}
                      checked={selectedThresholds.includes(t)}
                      onChange={() => toggleThreshold(t)}
                      className="h-3.5 w-3.5 accent-brand-600"
                    />
                    <span className="text-xs font-medium text-zinc-700">{t}%</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Inactive days */}
            <div>
              <label className="text-xs font-medium text-zinc-600 block mb-1.5">
                Conta inativa após <span className="text-zinc-900 font-bold">{inactiveDays}</span> dias sem gasto
              </label>
              <input
                type="range"
                name="inactiveDays"
                min={1}
                max={30}
                value={inactiveDays}
                onChange={e => setInactiveDays(Number(e.target.value))}
                className="w-full accent-brand-600"
              />
              <div className="flex justify-between text-xs text-zinc-400 mt-0.5">
                <span>1 dia</span>
                <span>30 dias</span>
              </div>
            </div>

            {state?.error && <p className="text-xs text-danger-600">{state.error}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <Dialog.Close asChild>
                <Button type="button" variant="ghost" size="sm">Cancelar</Button>
              </Dialog.Close>
              <Button type="submit" size="sm">Salvar</Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

// ── Balance Display ─────────────────────────────────────────────────────────

function BalanceDisplay({ balance }: { balance: BalanceResult }) {
  if (balance.error) {
    return (
      <p className="text-xs text-danger-600 flex items-center gap-1">
        <AlertCircle className="h-3 w-3 shrink-0" />
        {balance.error}
      </p>
    )
  }

  const fmtBrl = (n: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: balance.currency || 'BRL', maximumFractionDigits: 2 }).format(n)

  if (balance.platform === 'meta') {
    return (
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
        <span className="text-zinc-500">
          Saldo: <span className="font-semibold text-zinc-800">{fmtBrl(balance.grossBalance)}</span>
          <span className="text-zinc-300 mx-1">→</span>
          <span className="font-semibold text-success-700">{fmtBrl(balance.netBalance)}</span>
          <span className="text-zinc-400 ml-0.5">líq.</span>
        </span>
        {balance.hasPendingInvoice && (
          <span className="inline-flex items-center rounded-full bg-warning-100 px-2 py-0.5 text-[10px] font-semibold text-warning-700">
            Fatura pendente
          </span>
        )}
      </div>
    )
  }

  return (
    <p className="text-xs text-zinc-500">
      Disponível: <span className="font-semibold text-zinc-800">{fmtBrl(balance.grossBalance)}</span>
    </p>
  )
}

// ── Main Component ──────────────────────────────────────────────────────────

type ModalMode = null | { mode: 'create' } | { mode: 'edit'; view: SavedView }

export function MonitorClient({
  accounts,
  clients,
  alertEvents,
  configMap,
  dailyAvgByAccount,
  daysRemaining,
  workspaceId,
  savedViews,
  stats30dByAccount,
}: MonitorClientProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [platform, setPlatform] = useState<'all' | 'meta' | 'google'>('all')
  const [clientFilter, setClientFilter] = useState<string>('all')
  const [showInactive, setShowInactive] = useState(false)
  const [alertsExpanded, setAlertsExpanded] = useState(true)
  const [activeTab, setActiveTab] = useState<'monitor' | string>('monitor')
  const [modalMode, setModalMode] = useState<ModalMode>(null)
  const [accountBalances, setAccountBalances] = useState<Record<string, BalanceResult>>({})
  const [isCheckingBalances, setIsCheckingBalances] = useState(false)

  async function handleCheckBalances() {
    if (isCheckingBalances) return
    setIsCheckingBalances(true)
    try {
      const res = await fetch('/api/balance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountIds: accounts.map(a => a.id), workspaceId }),
      })
      const data = await res.json() as { balances?: Record<string, BalanceResult>; error?: string }
      if (data.balances) setAccountBalances(data.balances)
    } catch {
      // silent — user can retry
    } finally {
      setIsCheckingBalances(false)
    }
  }

  function handleModalClose() {
    setModalMode(null)
    router.refresh()
  }

  const clientMap = Object.fromEntries(clients.map(c => [c.id, c.name]))
  const accountMap = Object.fromEntries(accounts.map(a => [a.id, a]))

  const unackedAlerts = alertEvents.filter(e => !e.acknowledged_at)
  const hasAlerts = unackedAlerts.length > 0

  function handleAck(alertId: string) {
    startTransition(async () => {
      await acknowledgeAlertAction(alertId)
      router.refresh()
    })
  }

  function handleAckAll() {
    startTransition(async () => {
      await acknowledgeAllAlertsAction(workspaceId)
      router.refresh()
    })
  }

  const filtered = accounts.filter(a => {
    if (platform !== 'all' && a.platform !== platform) return false
    if (clientFilter !== 'all' && a.client_id !== clientFilter) return false
    if (showInactive) {
      const dailyAvg = dailyAvgByAccount[a.id] ?? 0
      return dailyAvg < 1 || a.status === 'expired' || a.status === 'error'
    }
    return true
  })

  // Summary KPIs
  const totalSpend = accounts.reduce((s, a) => s + (a.monthly_spend ?? 0), 0)
  const totalBudget = accounts.reduce((s, a) => s + (a.monthly_budget ?? 0), 0)
  const totalProjected = accounts.reduce((s, a) => {
    const daily = dailyAvgByAccount[a.id] ?? 0
    return s + (a.monthly_spend ?? 0) + daily * daysRemaining
  }, 0)
  const inactiveCount = accounts.filter(a => (dailyAvgByAccount[a.id] ?? 0) < 1).length
  const errorCount = accounts.filter(a => a.status === 'error' || a.status === 'expired').length

  const activeView = activeTab !== 'monitor'
    ? savedViews.find(v => v.id === activeTab)
    : null

  return (
    <div className="p-6 space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-zinc-900">Monitor de Verbas</h1>
          <p className="text-sm text-zinc-500 mt-0.5">Visão consolidada das contas de anúncios</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => router.refresh()} className="text-zinc-500">
            <RefreshCw className={`h-3.5 w-3.5 ${isPending ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={handleCheckBalances}
            disabled={isCheckingBalances}
          >
            {isCheckingBalances
              ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
              : <Banknote className="h-3.5 w-3.5" />
            }
            {isCheckingBalances ? 'Verificando…' : 'Verificar Saldos'}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setModalMode({ mode: 'create' })}>
            <Plus className="h-3.5 w-3.5" />
            Nova visualização
          </Button>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-px">
        <button
          onClick={() => setActiveTab('monitor')}
          className={`flex items-center gap-1.5 shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'monitor'
              ? 'bg-zinc-900 text-white'
              : 'bg-white border border-zinc-200 text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50'
          }`}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          Monitor
        </button>
        {savedViews.map(view => (
          <button
            key={view.id}
            onClick={() => setActiveTab(view.id)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors max-w-40 truncate ${
              activeTab === view.id
                ? 'bg-brand-600 text-white'
                : 'bg-white border border-zinc-200 text-zinc-600 hover:border-brand-300 hover:text-brand-700'
            }`}
          >
            {view.name}
          </button>
        ))}
        <button
          onClick={() => setModalMode({ mode: 'create' })}
          title="Nova visualização"
          className="shrink-0 flex items-center justify-center h-7 w-7 rounded-lg border border-dashed border-zinc-300 text-zinc-400 hover:border-brand-400 hover:text-brand-500 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* View modal */}
      {modalMode !== null && (
        <ViewModal
          key={modalMode.mode === 'create' ? 'create' : modalMode.view.id}
          open
          onClose={handleModalClose}
          workspaceId={workspaceId}
          accounts={accounts}
          clients={clients}
          view={modalMode.mode === 'edit' ? modalMode.view : undefined}
        />
      )}

      {/* Active view table */}
      {activeView && (
        <ViewTable
          view={activeView}
          allAccounts={accounts}
          stats30dByAccount={stats30dByAccount}
          clients={clients}
          workspaceId={workspaceId}
          onEdit={v => setModalMode({ mode: 'edit', view: v })}
          onDeleted={() => { setActiveTab('monitor'); router.refresh() }}
        />
      )}

      {/* Monitor content — only shown when Monitor tab is active */}
      {activeTab === 'monitor' && (<>

      {/* ── Alerts panel ─────────────────────────────────────────────────── */}
      {hasAlerts && (
        <div className="rounded-xl border border-danger-200 bg-danger-50">
          <button
            onClick={() => setAlertsExpanded(v => !v)}
            className="w-full flex items-center justify-between px-4 py-3 text-left"
          >
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-danger-500" />
              <span className="text-sm font-semibold text-danger-700">
                {unackedAlerts.length} alerta{unackedAlerts.length !== 1 ? 's' : ''} ativo{unackedAlerts.length !== 1 ? 's' : ''}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Button
                size="sm"
                variant="ghost"
                disabled={isPending}
                onClick={e => { e.stopPropagation(); handleAckAll() }}
                className="text-danger-600 hover:bg-danger-100 text-xs h-6 px-2"
              >
                <BellOff className="h-3 w-3" />
                Marcar todas como lidas
              </Button>
              {alertsExpanded
                ? <ChevronUp className="h-4 w-4 text-danger-400" />
                : <ChevronDown className="h-4 w-4 text-danger-400" />
              }
            </div>
          </button>

          {alertsExpanded && (
            <ul className="border-t border-danger-200 divide-y divide-danger-100">
              {unackedAlerts.map(alert => {
                const account = accountMap[alert.ad_account_id]
                const label = ALERT_LABELS[alert.type]?.(alert.payload) ?? alert.type
                const variant = ALERT_TYPE_VARIANT[alert.type] ?? 'default'
                return (
                  <li key={alert.id} className="flex items-center justify-between px-4 py-2.5 gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge variant={variant}>{alert.type === 'spend_threshold' ? 'Verba' : alert.type === 'inactive' ? 'Inativa' : 'Token'}</Badge>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-zinc-800 truncate">
                          {account?.account_name ?? account?.external_account_id ?? 'Conta desconhecida'}
                        </p>
                        <p className="text-xs text-zinc-500">{label}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-zinc-400">{fmtRelative(alert.created_at)}</span>
                      <button
                        title="Marcar como lido"
                        disabled={isPending}
                        onClick={() => handleAck(alert.id)}
                        className="p-1 rounded text-zinc-400 hover:text-zinc-700 hover:bg-white/60 transition-colors disabled:opacity-40"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      {/* KPI row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Gasto do mês', value: fmtCurrency(totalSpend), sub: 'acumulado' },
          { label: 'Orçamento total', value: fmtCurrency(totalBudget), sub: 'configurado' },
          {
            label: 'Projeção até fim do mês',
            value: fmtCurrency(totalProjected),
            sub: `+${daysRemaining} dias`,
            icon: <TrendingUp className="h-4 w-4 text-brand-500" />,
          },
          {
            label: 'Atenção necessária',
            value: String(inactiveCount + errorCount),
            sub: `${inactiveCount} inativas · ${errorCount} erros`,
            highlight: inactiveCount + errorCount > 0,
          },
        ].map(kpi => (
          <div key={kpi.label} className={`rounded-lg border px-4 py-3 bg-white ${kpi.highlight ? 'border-danger-200' : 'border-zinc-200'}`}>
            <div className="flex items-center justify-between">
              <p className="text-xs text-zinc-400">{kpi.label}</p>
              {kpi.icon}
            </div>
            <p className={`mt-1 text-xl font-bold ${kpi.highlight ? 'text-danger-600' : 'text-zinc-900'}`}>{kpi.value}</p>
            <p className="text-xs text-zinc-400 mt-0.5">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-md border border-zinc-200 bg-white overflow-hidden text-xs">
          {(['all', 'meta', 'google'] as const).map(p => (
            <button
              key={p}
              onClick={() => setPlatform(p)}
              className={`px-3 py-1.5 font-medium transition-colors ${platform === p ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:bg-zinc-50'}`}
            >
              {p === 'all' ? 'Todas' : PLATFORM_LABELS[p]}
            </button>
          ))}
        </div>

        {clients.length > 1 && (
          <select
            value={clientFilter}
            onChange={e => setClientFilter(e.target.value)}
            className="h-7 rounded-md border border-zinc-200 bg-white px-2 text-xs text-zinc-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="all">Todos os clientes</option>
            {clients.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}

        <button
          onClick={() => setShowInactive(v => !v)}
          className={`h-7 px-3 rounded-md border text-xs font-medium transition-colors ${showInactive ? 'bg-warning-100 border-warning-200 text-warning-700' : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-50'}`}
        >
          {showInactive ? 'Ver todas' : 'Apenas inativas/erros'}
        </button>
      </div>

      {/* Account cards */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white px-6 py-16 text-center">
          <Wifi className="mx-auto h-10 w-10 text-zinc-200 mb-3" />
          <p className="text-sm text-zinc-500">Nenhuma conta encontrada com os filtros selecionados.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map(account => {
            const dailyAvg = dailyAvgByAccount[account.id] ?? 0
            const projected = (account.monthly_spend ?? 0) + dailyAvg * daysRemaining
            const budget = account.monthly_budget ?? 0
            const pct = budget > 0 ? Math.min(((account.monthly_spend ?? 0) / budget) * 100, 100) : 0
            const projPct = budget > 0 ? Math.min((projected / budget) * 100, 100) : 0
            const isInactive = dailyAvg < 1 && account.status === 'active'
            const clientName = clientMap[account.client_id] ?? 'Cliente'
            const accountAlerts = unackedAlerts.filter(a => a.ad_account_id === account.id)

            return (
              <div
                key={account.id}
                className={`rounded-xl border bg-white transition-colors ${
                  isInactive
                    ? 'border-warning-200'
                    : account.status !== 'active'
                    ? 'border-danger-200'
                    : accountAlerts.length > 0
                    ? 'border-danger-200'
                    : 'border-zinc-200'
                }`}
              >
                <Link href={`/workspace/${workspaceId}/clients/${account.client_id}`} className="block p-4">
                  {/* Header */}
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-1.5 mb-0.5">
                        {statusIcon(account.status)}
                        <span className="text-sm font-semibold text-zinc-900">
                          {account.account_name ?? account.external_account_id}
                        </span>
                        {accountAlerts.length > 0 && (
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-danger-500 text-[9px] font-bold text-white">
                            {accountAlerts.length}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400">{clientName} · {PLATFORM_LABELS[account.platform]}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-bold text-zinc-900">
                        {fmtCurrency(account.monthly_spend, account.account_currency)}
                      </p>
                      {budget > 0 && (
                        <p className="text-xs text-zinc-400">de {fmtCurrency(budget, account.account_currency)}</p>
                      )}
                    </div>
                  </div>

                  {/* Progress bar */}
                  {budget > 0 && (
                    <div className="mb-3">
                      <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                        <span>{pct.toFixed(0)}% consumido</span>
                        <span>projeção: {projPct.toFixed(0)}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${consumptionColor(pct)} transition-all`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Footer */}
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    {isInactive ? (
                      <span className="text-warning-600 font-medium flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" />
                        Sem gasto nos últimos 7 dias
                      </span>
                    ) : account.last_error ? (
                      <span className="text-danger-600 font-medium flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" />
                        {account.last_error_type
                          ? ERROR_TYPE_ACTIONS[account.last_error_type as SyncErrorType]
                          : 'Erro de sincronização'}
                      </span>
                    ) : (
                      <span>Média 7d: {fmtCurrency(dailyAvg * 7, account.account_currency)}</span>
                    )}
                    <span>Sync: {fmtRelative(account.last_synced_at)}</span>
                  </div>
                </Link>

                {/* Balance info — shown after checking */}
                {accountBalances[account.id] && (
                  <div className="px-4 py-2 border-t border-zinc-100">
                    <BalanceDisplay balance={accountBalances[account.id]} />
                  </div>
                )}

                {/* Alert config button — outside the link */}
                <div className={`px-4 pb-3 flex justify-end ${accountBalances[account.id] ? '' : '-mt-1'}`}>
                  <AlertConfigDialog
                    account={account}
                    config={configMap[account.id]}
                    workspaceId={workspaceId}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
      </>)}
    </div>
  )
}
