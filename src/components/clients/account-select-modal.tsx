'use client'

import { useEffect, useState } from 'react'
import {
  Dialog, DialogContent, DialogHeader, DialogFooter,
  DialogBody, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Loader2, AlertCircle, CheckSquare, Square } from 'lucide-react'
import type { AdAccountInfo } from '@/lib/ads/types'

interface Props {
  platform:    'meta' | 'google'
  open:        boolean
  onOpenChange: (open: boolean) => void
  onSuccess:   (count: number) => void
}

type Status = 'idle' | 'loading' | 'ready' | 'error'

const PLATFORM_LABEL = { meta: 'Meta Ads', google: 'Google Ads' }

const STATUS_VARIANT: Record<string, 'active' | 'warning' | 'archived' | 'default'> = {
  active:       'active',
  expired:      'warning',
  disconnected: 'archived',
  error:        'default',
  pending:      'default',
}
const STATUS_LABEL: Record<string, string> = {
  active:       'Ativo',
  expired:      'Expirado',
  disconnected: 'Desconectado',
  error:        'Erro',
  pending:      'Pendente',
}

function fmtSpend(n: number | undefined, currency = 'BRL') {
  if (n == null) return null
  return new Intl.NumberFormat('pt-BR', {
    style:              'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(n)
}

export function AccountSelectModal({ platform, open, onOpenChange, onSuccess }: Props) {
  const [status,    setStatus]    = useState<Status>('idle')
  const [accounts,  setAccounts]  = useState<AdAccountInfo[]>([])
  const [selected,  setSelected]  = useState<Set<string>>(new Set())
  const [saving,    setSaving]    = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  // Fetch available accounts when modal opens
  useEffect(() => {
    if (!open) return
    setStatus('loading')
    setAccounts([])
    setSelected(new Set())
    setSaveError(null)

    fetch(`/api/oauth/${platform}/pending`)
      .then(async (res) => {
        const data = await res.json() as { accounts?: AdAccountInfo[]; error?: string }
        if (!res.ok) throw new Error(data.error ?? 'Erro ao buscar contas')
        const list = data.accounts ?? []
        setAccounts(list)
        setSelected(new Set(list.map((a) => a.externalId)))
        setStatus('ready')
      })
      .catch((err: Error) => {
        console.error(err)
        setStatus('error')
      })
  }, [open, platform])

  function toggleAll() {
    if (selected.size === accounts.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(accounts.map((a) => a.externalId)))
    }
  }

  function toggle(externalId: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(externalId)) next.delete(externalId)
      else next.add(externalId)
      return next
    })
  }

  async function handleConfirm() {
    setSaving(true)
    setSaveError(null)
    const payload = accounts.filter((a) => selected.has(a.externalId))

    try {
      const res = await fetch(`/api/oauth/${platform}/select`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ selected: payload }),
      })
      const data = await res.json() as { count?: number; error?: string }
      if (!res.ok) throw new Error(data.error ?? 'Erro ao salvar')
      onOpenChange(false)
      onSuccess(data.count ?? payload.length)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Erro ao salvar contas')
    } finally {
      setSaving(false)
    }
  }

  const allSelected  = accounts.length > 0 && selected.size === accounts.length
  const noneSelected = selected.size === 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Selecionar contas {PLATFORM_LABEL[platform]}</DialogTitle>
          <DialogDescription>
            Escolha quais contas vincular a este cliente. Você poderá adicionar mais depois.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="max-h-[380px] overflow-y-auto p-0">
          {status === 'loading' && (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              Buscando contas disponíveis…
            </div>
          )}

          {status === 'error' && (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <AlertCircle className="h-8 w-8 text-danger-400" />
              <p className="text-sm font-medium text-zinc-700">Não foi possível carregar as contas.</p>
              <p className="text-xs text-zinc-400">O token pode ter expirado. Tente conectar novamente.</p>
            </div>
          )}

          {status === 'ready' && accounts.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <p className="text-sm font-medium text-zinc-700">Nenhuma conta encontrada.</p>
              <p className="text-xs text-zinc-400">
                Verifique se você tem acesso a alguma conta {PLATFORM_LABEL[platform]} nesta autorização.
              </p>
            </div>
          )}

          {status === 'ready' && accounts.length > 0 && (
            <>
              {/* Select all toggle */}
              <button
                onClick={toggleAll}
                className="flex w-full items-center gap-2.5 border-b border-zinc-100 px-5 py-3 text-sm text-zinc-600 hover:bg-zinc-50 transition-colors"
              >
                {allSelected
                  ? <CheckSquare className="h-4 w-4 text-brand-500 shrink-0" />
                  : <Square className="h-4 w-4 text-zinc-300 shrink-0" />
                }
                {allSelected ? 'Desselecionar todas' : 'Selecionar todas'}
                <span className="ml-auto text-xs text-zinc-400">{accounts.length} conta{accounts.length !== 1 ? 's' : ''}</span>
              </button>

              {/* Account list */}
              <ul className="divide-y divide-zinc-100">
                {accounts.map((account) => {
                  const isSelected = selected.has(account.externalId)
                  const spend      = fmtSpend(account.monthlySpend, account.currency)

                  return (
                    <li key={account.externalId}>
                      <button
                        onClick={() => toggle(account.externalId)}
                        className="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-zinc-50 transition-colors"
                      >
                        {isSelected
                          ? <CheckSquare className="h-4 w-4 text-brand-500 shrink-0" />
                          : <Square className="h-4 w-4 text-zinc-300 shrink-0" />
                        }
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-zinc-900 truncate">{account.name}</p>
                          <p className="text-xs text-zinc-400">
                            {account.externalId}
                            {spend && <> · <span className="text-zinc-500">{spend} este mês</span></>}
                          </p>
                        </div>
                        <Badge variant={STATUS_VARIANT[account.status] ?? 'default'}>
                          {STATUS_LABEL[account.status] ?? account.status}
                        </Badge>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </DialogBody>

        <DialogFooter>
          {saveError && (
            <p className="mr-auto text-xs text-danger-600">{saveError}</p>
          )}
          <Button
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={noneSelected || saving || status !== 'ready'}
            loading={saving}
          >
            {saving
              ? 'Salvando…'
              : `Vincular ${selected.size > 0 ? `${selected.size} ` : ''}conta${selected.size !== 1 ? 's' : ''}`
            }
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
