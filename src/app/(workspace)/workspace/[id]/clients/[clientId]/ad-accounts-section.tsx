'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { AlertCircle, Banknote, CheckCircle2, Clock, Loader2, RefreshCw, Wifi, WifiOff } from 'lucide-react'
import { ERROR_TYPE_ACTIONS, type SyncErrorType } from '@/lib/ads/types'
import type { BalanceResult } from '@/lib/ads/balance'
import { AccountSelectModal } from '@/components/clients/account-select-modal'

type AdAccount = {
  id: string
  platform: 'meta' | 'google'
  external_account_id: string
  account_name: string | null
  status: string
  last_synced_at: string | null
  last_error: string | null
  last_error_type: string | null
  monthly_spend: number | null
  account_currency: string | null
  token_expires_at: string | null
}

type Client = {
  id: string
  name: string
  platforms: string[] | null
}

interface AdAccountsSectionProps {
  client: Client
  adAccounts: AdAccount[]
  workspaceId: string
  openSelect?: 'meta' | 'google' | null
}

const META_ICON = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
    <path d="M12 2.04c-5.5 0-10 4.49-10 10.02 0 5 3.66 9.15 8.44 9.9v-7H7.9v-2.9h2.54V9.85c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.23.19 2.23.19v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.45 2.9h-2.33v7a10 10 0 0 0 8.44-9.9c0-5.53-4.5-10.02-10-10.02z" />
  </svg>
)

const GOOGLE_ICON = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
)

function formatCurrency(amount: number | null, currency: string | null): string {
  if (amount === null) return '—'
  const c = currency ?? 'BRL'
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: c, maximumFractionDigits: 0 }).format(amount)
}

function formatRelativeDate(isoStr: string | null): string {
  if (!isoStr) return 'Nunca'
  const diff = Date.now() - new Date(isoStr).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'Agora'
  if (mins < 60) return `${mins}min atrás`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h atrás`
  return `${Math.floor(hrs / 24)}d atrás`
}

function statusBadge(account: AdAccount) {
  if (account.status === 'active') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-success-700">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Ativo
      </span>
    )
  }
  if (account.status === 'expired') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-warning-700">
        <Clock className="h-3.5 w-3.5" />
        Token expirado
      </span>
    )
  }
  if (account.status === 'error') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-danger-700">
        <AlertCircle className="h-3.5 w-3.5" />
        Erro
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500">
      <WifiOff className="h-3.5 w-3.5" />
      {account.status}
    </span>
  )
}

export function AdAccountsSection({ client, adAccounts, workspaceId, openSelect }: AdAccountsSectionProps) {
  const router   = useRouter()
  const pathname = usePathname()

  const [syncing,          setSyncing]          = useState<string | null>(null)
  const [accountBalances,  setAccountBalances]  = useState<Record<string, BalanceResult>>({})
  const [isCheckingBalances, setIsCheckingBalances] = useState(false)
  const [metaSelectOpen,   setMetaSelectOpen]   = useState(false)
  const [googleSelectOpen, setGoogleSelectOpen] = useState(false)

  // Open the appropriate modal when redirected back from OAuth
  useEffect(() => {
    if (openSelect === 'meta')   setMetaSelectOpen(true)
    if (openSelect === 'google') setGoogleSelectOpen(true)
  }, [openSelect])

  function handleSelectClose(platform: 'meta' | 'google') {
    if (platform === 'meta')   setMetaSelectOpen(false)
    if (platform === 'google') setGoogleSelectOpen(false)
    // Remove ?meta_oauth=select / ?google_oauth=select from the URL
    router.replace(pathname, { scroll: false })
  }

  function handleSelectSuccess(_count: number) {
    router.refresh()
  }

  const metaAccounts   = adAccounts.filter(a => a.platform === 'meta')
  const googleAccounts = adAccounts.filter(a => a.platform === 'google')

  const platforms   = (client.platforms ?? ['meta', 'google']) as Array<'meta' | 'google'>
  const wantsMeta   = platforms.includes('meta')
  const wantsGoogle = platforms.includes('google')

  function connectUrl(platform: 'meta' | 'google') {
    const returnTo = `/workspace/${workspaceId}/clients/${client.id}`
    return `/api/oauth/${platform}/init?clientId=${client.id}&workspaceId=${workspaceId}&returnTo=${encodeURIComponent(returnTo)}`
  }

  async function handleSync(accountId: string) {
    setSyncing(accountId)
    try {
      await fetch(`/api/cron/sync-campaigns?workspaceId=${workspaceId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.NEXT_PUBLIC_CRON_SECRET ?? ''}` },
      })
      router.refresh()
    } finally {
      setSyncing(null)
    }
  }

  async function handleCheckBalances() {
    if (isCheckingBalances || adAccounts.length === 0) return
    setIsCheckingBalances(true)
    try {
      const res = await fetch('/api/balance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountIds: adAccounts.map(a => a.id), workspaceId }),
      })
      const data = await res.json() as { balances?: Record<string, BalanceResult>; error?: string }
      if (data.balances) setAccountBalances(data.balances)
    } catch {
      // silent — user can retry
    } finally {
      setIsCheckingBalances(false)
    }
  }

  return (
    <>
      <AccountSelectModal
        platform="meta"
        open={metaSelectOpen}
        onOpenChange={(open) => { if (!open) handleSelectClose('meta') }}
        onSuccess={handleSelectSuccess}
      />
      <AccountSelectModal
        platform="google"
        open={googleSelectOpen}
        onOpenChange={(open) => { if (!open) handleSelectClose('google') }}
        onSuccess={handleSelectSuccess}
      />

      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-900">Contas de anúncios</h2>
          {adAccounts.length > 0 && (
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
          )}
        </div>

        {/* Meta section */}
        {wantsMeta && (
          <PlatformSection
            label="Meta Ads"
            icon={META_ICON}
            accounts={metaAccounts}
            connectUrl={connectUrl('meta')}
            syncing={syncing}
            onSync={handleSync}
            balances={accountBalances}
          />
        )}

        {/* Google section */}
        {wantsGoogle && (
          <PlatformSection
            label="Google Ads"
            icon={GOOGLE_ICON}
            accounts={googleAccounts}
            connectUrl={connectUrl('google')}
            syncing={syncing}
            onSync={handleSync}
            balances={accountBalances}
          />
        )}

        {!wantsMeta && !wantsGoogle && (
          <p className="text-sm text-zinc-500">Nenhuma plataforma configurada para este cliente.</p>
        )}
      </div>
    </>
  )
}

function AccountBalanceRow({ balance }: { balance: BalanceResult }) {
  if (balance.error) {
    return (
      <p className="text-xs text-danger-600 mt-1 flex items-center gap-1">
        <AlertCircle className="h-3 w-3 shrink-0" />
        Saldo: {balance.error}
      </p>
    )
  }

  const fmtBrl = (n: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: balance.currency || 'BRL', maximumFractionDigits: 2 }).format(n)

  if (balance.platform === 'meta') {
    return (
      <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
        <span className="text-zinc-500">
          Saldo: <span className="font-semibold text-zinc-700">{fmtBrl(balance.grossBalance)}</span>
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
    <p className="text-xs text-zinc-500 mt-1.5">
      Disponível: <span className="font-semibold text-zinc-700">{fmtBrl(balance.grossBalance)}</span>
    </p>
  )
}

function PlatformSection({
  label,
  icon,
  accounts,
  connectUrl,
  syncing,
  onSync,
  balances,
}: {
  label: string
  icon: React.ReactNode
  accounts: AdAccount[]
  connectUrl: string
  syncing: string | null
  onSync: (id: string) => void
  balances: Record<string, BalanceResult>
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-100">
        <div className="flex items-center gap-2 text-sm font-medium text-zinc-800">
          {icon}
          {label}
          {accounts.length > 0 && (
            <Badge variant="default" className="ml-1 text-xs">{accounts.length}</Badge>
          )}
        </div>
        <Button size="sm" variant="secondary" asChild>
          <a href={connectUrl}>
            <Wifi className="h-3.5 w-3.5" />
            {accounts.length > 0 ? 'Adicionar conta' : `Conectar ${label}`}
          </a>
        </Button>
      </div>

      {/* Account rows */}
      {accounts.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-zinc-400">
          Nenhuma conta {label} conectada.
        </div>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {accounts.map(account => (
            <li key={account.id} className="flex items-center justify-between px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-zinc-900 truncate">
                  {account.account_name ?? account.external_account_id}
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  ID: {account.external_account_id} · Sincronizado:{' '}
                  <span suppressHydrationWarning>{formatRelativeDate(account.last_synced_at)}</span>
                </p>
                {account.last_error && (
                  <p className="text-xs text-danger-600 mt-1 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3 shrink-0" />
                    {account.last_error_type
                      ? ERROR_TYPE_ACTIONS[account.last_error_type as SyncErrorType]
                      : account.last_error}
                  </p>
                )}
                {balances[account.id] && <AccountBalanceRow balance={balances[account.id]} />}
              </div>

              <div className="ml-4 flex items-center gap-4">
                <div className="text-right">
                  <p className="text-sm font-semibold text-zinc-900">
                    {formatCurrency(account.monthly_spend, account.account_currency)}
                  </p>
                  <p className="text-xs text-zinc-400">este mês</p>
                </div>

                {statusBadge(account)}

                <button
                  title="Sincronizar agora"
                  disabled={syncing === account.id}
                  onClick={() => onSync(account.id)}
                  className="text-zinc-400 hover:text-zinc-700 disabled:opacity-40 transition-colors"
                >
                  <RefreshCw className={`h-4 w-4 ${syncing === account.id ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
