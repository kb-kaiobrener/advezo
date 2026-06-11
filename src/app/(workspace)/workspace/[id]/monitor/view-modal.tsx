'use client'

import { useActionState, useEffect, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { saveAccountViewAction } from '@/lib/actions/account-views'

export interface SavedView {
  id: string
  name: string
  account_ids: string[]
  columns: string[]
  created_at: string
  updated_at: string
}

interface ViewAccount {
  id: string
  platform: string
  account_name: string | null
  external_account_id: string
  client_id: string
}

interface ViewModalProps {
  open: boolean
  onClose: () => void
  workspaceId: string
  accounts: ViewAccount[]
  clients: { id: string; name: string }[]
  view?: SavedView
}

const PLATFORM_LABEL: Record<string, string> = { meta: 'Meta Ads', google: 'Google Ads' }

export const ALL_COLUMNS = [
  { id: 'spend',       label: 'Gasto' },
  { id: 'impressions', label: 'Impressões' },
  { id: 'clicks',      label: 'Cliques' },
  { id: 'ctr',         label: 'CTR' },
  { id: 'cpc',         label: 'CPC' },
  { id: 'cpm',         label: 'CPM' },
  { id: 'roas',        label: 'ROAS' },
  { id: 'balance',     label: 'Saldo' },
] as const

const DEFAULT_COLUMNS = ['spend', 'impressions', 'clicks', 'ctr', 'cpc']

export function ViewModal({ open, onClose, workspaceId, accounts, clients, view }: ViewModalProps) {
  const isEdit = Boolean(view)
  const [state, formAction] = useActionState(saveAccountViewAction, null)
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>(view?.account_ids ?? [])
  const [selectedColumns, setSelectedColumns] = useState<string[]>(view?.columns ?? DEFAULT_COLUMNS)

  useEffect(() => {
    if (state?.success) onClose()
  }, [state?.success]) // eslint-disable-line react-hooks/exhaustive-deps

  function toggleAccount(id: string) {
    setSelectedAccounts(prev =>
      prev.includes(id) ? prev.filter(a => a !== id) : [...prev, id]
    )
  }

  function toggleColumn(id: string) {
    setSelectedColumns(prev =>
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    )
  }

  // Group accounts by client
  const clientMap = Object.fromEntries(clients.map(c => [c.id, c.name]))
  const byClient = clients
    .map(client => ({
      client,
      accounts: accounts.filter(a => a.client_id === client.id),
    }))
    .filter(g => g.accounts.length > 0)

  // Accounts without a matching client
  const orphanAccounts = accounts.filter(
    a => !clients.find(c => c.id === a.client_id)
  )

  const allGroups = [
    ...byClient,
    ...(orphanAccounts.length > 0 ? [{ client: { id: '_orphan', name: 'Sem cliente' }, accounts: orphanAccounts }] : []),
  ]

  const selectAll = () => setSelectedAccounts(accounts.map(a => a.id))
  const clearAll = () => setSelectedAccounts([])

  return (
    <Dialog.Root open={open} onOpenChange={o => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-xl border border-zinc-200 bg-white shadow-xl flex flex-col max-h-[90vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100 shrink-0">
            <Dialog.Title className="text-sm font-semibold text-zinc-900">
              {isEdit ? 'Editar visualização' : 'Nova visualização'}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button className="rounded p-1 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <form action={formAction} className="flex flex-col flex-1 overflow-hidden">
            <input type="hidden" name="workspaceId" value={workspaceId} />
            {isEdit && <input type="hidden" name="viewId" value={view!.id} />}
            <input type="hidden" name="accountIds" value={JSON.stringify(selectedAccounts)} />
            <input type="hidden" name="columns" value={JSON.stringify(selectedColumns)} />

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* Name */}
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Nome da visualização
                </label>
                <input
                  name="name"
                  defaultValue={view?.name}
                  placeholder="Ex: Clientes Meta, Top Google, Semana Ativa…"
                  required
                  className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-400"
                />
              </div>

              {/* Accounts */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-zinc-700">
                    Contas incluídas
                    {selectedAccounts.length > 0 && (
                      <span className="ml-1.5 text-brand-600 font-semibold">{selectedAccounts.length} selecionada{selectedAccounts.length !== 1 ? 's' : ''}</span>
                    )}
                  </label>
                  <div className="flex gap-2 text-xs text-zinc-400">
                    <button type="button" onClick={selectAll} className="hover:text-brand-600 transition-colors">Todas</button>
                    <span>·</span>
                    <button type="button" onClick={clearAll} className="hover:text-zinc-700 transition-colors">Nenhuma</button>
                  </div>
                </div>

                {accounts.length === 0 ? (
                  <p className="text-xs text-zinc-400 py-2">Nenhuma conta de anúncios conectada neste workspace.</p>
                ) : (
                  <div className="max-h-44 overflow-y-auto rounded-lg border border-zinc-200 divide-y divide-zinc-100">
                    {allGroups.map(({ client, accounts: groupAccounts }) => (
                      <div key={client.id}>
                        <p className="px-3 py-1.5 text-[10px] font-semibold text-zinc-400 uppercase tracking-wide bg-zinc-50">
                          {client.name}
                        </p>
                        {groupAccounts.map(account => (
                          <label
                            key={account.id}
                            className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-zinc-50 transition-colors"
                          >
                            <input
                              type="checkbox"
                              checked={selectedAccounts.includes(account.id)}
                              onChange={() => toggleAccount(account.id)}
                              className="h-3.5 w-3.5 accent-brand-600 shrink-0"
                            />
                            <span className="text-xs text-zinc-600 min-w-0">
                              <span className="font-medium text-zinc-800">
                                {account.account_name ?? account.external_account_id}
                              </span>
                              <span className="ml-1.5 text-zinc-400">{PLATFORM_LABEL[account.platform] ?? account.platform}</span>
                            </span>
                          </label>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Columns */}
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-2">
                  Colunas visíveis
                </label>
                <div className="flex flex-wrap gap-2">
                  {ALL_COLUMNS.map(col => (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => toggleColumn(col.id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors ${
                        selectedColumns.includes(col.id)
                          ? 'bg-brand-600 text-white border-brand-600'
                          : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50'
                      }`}
                    >
                      {col.label}
                    </button>
                  ))}
                </div>
              </div>

              {state?.error && (
                <p className="text-xs text-danger-600 rounded-md bg-danger-50 px-3 py-2">{state.error}</p>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-2 px-5 py-4 border-t border-zinc-100 shrink-0">
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" size="sm">
                {isEdit ? 'Salvar alterações' : 'Criar visualização'}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
