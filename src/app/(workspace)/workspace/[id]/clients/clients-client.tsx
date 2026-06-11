'use client'

import { useState, useTransition } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Users, Plus, Archive, RotateCcw, Mail, MailCheck, Pencil } from 'lucide-react'
import { formatDate } from '@/lib/utils'
import { CreateClientDialog } from '@/components/clients/create-client-dialog'
import { EditClientDialog } from '@/components/clients/edit-client-dialog'
import { archiveClientAction, restoreClientAction, inviteClientAction } from '@/lib/actions/clients'
import { useRouter } from 'next/navigation'

type Client = {
  id: string
  name: string
  email: string
  status: string
  platforms: string[]
  auth_user_id: string | null
  created_at: string
}

type Props = {
  clients: Client[]
  workspaceId: string
}

const PLATFORM_LABEL: Record<string, string> = { meta: 'Meta', google: 'Google' }

export function ClientsClient({ clients, workspaceId }: Props) {
  const [createOpen, setCreateOpen] = useState(false)
  const [editClient, setEditClient] = useState<Client | null>(null)
  const [isPending, startTransition] = useTransition()
  const [inviteStatus, setInviteStatus] = useState<Record<string, 'loading' | 'done' | 'error'>>({})
  const router = useRouter()

  function handleArchive(id: string) {
    startTransition(async () => {
      await archiveClientAction(id, workspaceId)
      router.refresh()
    })
  }

  function handleRestore(id: string) {
    startTransition(async () => {
      await restoreClientAction(id, workspaceId)
      router.refresh()
    })
  }

  async function handleInvite(clientId: string) {
    setInviteStatus((s) => ({ ...s, [clientId]: 'loading' }))
    const result = await inviteClientAction(clientId)
    setInviteStatus((s) => ({ ...s, [clientId]: result.error ? 'error' : 'done' }))
    if (!result.error) {
      setTimeout(() => setInviteStatus((s) => ({ ...s, [clientId]: 'done' })), 3000)
    }
  }

  return (
    <>
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">Clientes</h2>
            <p className="text-sm text-zinc-500 mt-0.5">
              {clients.filter((c) => c.status === 'active').length} ativo
              {clients.filter((c) => c.status === 'active').length !== 1 ? 's' : ''}
            </p>
          </div>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Novo cliente
          </Button>
        </div>

        <div className="rounded-lg border border-zinc-200 overflow-hidden bg-white">
          <table className="w-full">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50/50">
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">Cliente</th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">Plataformas</th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">Acesso</th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">Status</th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">Cadastro</th>
                <th className="px-5 py-3 text-right text-xs font-medium uppercase tracking-wide text-zinc-400">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {clients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center">
                    <Users className="mx-auto h-10 w-10 text-zinc-200 mb-3" />
                    <p className="text-sm font-medium text-zinc-500">Nenhum cliente cadastrado</p>
                    <p className="text-xs text-zinc-400 mt-1">
                      Cadastre o primeiro cliente para começar a gerenciar suas campanhas.
                    </p>
                    <Button size="sm" className="mt-4" onClick={() => setCreateOpen(true)}>
                      Cadastrar cliente
                    </Button>
                  </td>
                </tr>
              ) : (
                clients.map((client) => (
                  <tr
                    key={client.id}
                    className="hover:bg-zinc-50/50 transition-colors cursor-pointer"
                    onClick={() => router.push(`/workspace/${workspaceId}/clients/${client.id}`)}
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-xs font-bold text-zinc-600">
                          {client.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <p className="text-sm font-medium text-zinc-900">{client.name}</p>
                          <p className="text-xs text-zinc-400">{client.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex gap-1">
                        {client.platforms.map((p) => (
                          <Badge key={p} variant="info">
                            {PLATFORM_LABEL[p] ?? p}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-5 py-3.5" onClick={(e) => e.stopPropagation()}>
                      {client.auth_user_id ? (
                        <Badge variant="active" dot>Acesso ativo</Badge>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={inviteStatus[client.id] === 'loading' || inviteStatus[client.id] === 'done'}
                          onClick={() => handleInvite(client.id)}
                          className="text-zinc-500 hover:text-brand-600"
                        >
                          {inviteStatus[client.id] === 'done' ? (
                            <><MailCheck className="h-3.5 w-3.5 text-success-500" /> Convite enviado</>
                          ) : (
                            <><Mail className="h-3.5 w-3.5" /> Convidar</>
                          )}
                        </Button>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={client.status === 'active' ? 'active' : 'archived'} dot>
                        {client.status === 'active' ? 'Ativo' : 'Arquivado'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-sm text-zinc-500">
                      {formatDate(client.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditClient(client)}
                          className="text-zinc-500 hover:text-zinc-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Editar
                        </Button>
                        {client.status === 'active' ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleArchive(client.id)}
                            className="text-zinc-500 hover:text-danger-600"
                          >
                            <Archive className="h-3.5 w-3.5" />
                            Arquivar
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleRestore(client.id)}
                            className="text-zinc-500 hover:text-success-600"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Restaurar
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CreateClientDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        workspaceId={workspaceId}
      />

      {editClient && (
        <EditClientDialog
          open={!!editClient}
          onOpenChange={(open) => !open && setEditClient(null)}
          client={editClient}
        />
      )}
    </>
  )
}
