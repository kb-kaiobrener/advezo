'use client'

import { useState, useTransition } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Building2, Plus, Archive, RotateCcw } from 'lucide-react'
import { formatDate } from '@/lib/utils'
import { CreateWorkspaceDialog } from '@/components/workspaces/create-workspace-dialog'
import { archiveWorkspaceAction, restoreWorkspaceAction } from '@/lib/actions/workspaces'
import { useRouter } from 'next/navigation'

type Workspace = {
  id: string
  name: string
  status: string
  created_at: string
  owner_id: string | null
  clientCount: number
}

export function WorkspacesClient({ workspaces }: { workspaces: Workspace[] }) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function handleArchive(id: string) {
    startTransition(async () => {
      await archiveWorkspaceAction(id)
      router.refresh()
    })
  }

  function handleRestore(id: string) {
    startTransition(async () => {
      await restoreWorkspaceAction(id)
      router.refresh()
    })
  }

  return (
    <>
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">Workspaces</h2>
            <p className="text-sm text-zinc-500 mt-0.5">
              {workspaces.length} workspace{workspaces.length !== 1 ? 's' : ''} no total
            </p>
          </div>
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Novo workspace
          </Button>
        </div>

        <div className="rounded-lg border border-zinc-200 overflow-hidden bg-white">
          <table className="w-full">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50/50">
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Workspace
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Clientes
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Status
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Criado em
                </th>
                <th className="px-5 py-3 text-right text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {workspaces.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-16 text-center">
                    <Building2 className="mx-auto h-10 w-10 text-zinc-200 mb-3" />
                    <p className="text-sm font-medium text-zinc-500">Nenhum workspace ainda</p>
                    <p className="text-xs text-zinc-400 mt-1">
                      Crie o primeiro workspace para uma agência ou gestor.
                    </p>
                    <Button size="sm" className="mt-4" onClick={() => setDialogOpen(true)}>
                      Criar workspace
                    </Button>
                  </td>
                </tr>
              ) : (
                workspaces.map((ws) => (
                  <tr key={ws.id} className="hover:bg-zinc-50/50 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-100 text-xs font-bold text-brand-700">
                          {ws.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <p className="text-sm font-medium text-zinc-900">{ws.name}</p>
                          <p className="text-xs text-zinc-400 font-mono">{ws.id.slice(0, 8)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-sm text-zinc-600">{ws.clientCount}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant={ws.status === 'active' ? 'active' : 'archived'}
                        dot
                      >
                        {ws.status === 'active' ? 'Ativo' : 'Arquivado'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-sm text-zinc-500">
                      {formatDate(ws.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {ws.status === 'active' ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleArchive(ws.id)}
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
                          onClick={() => handleRestore(ws.id)}
                          className="text-zinc-500 hover:text-success-600"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Restaurar
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CreateWorkspaceDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </>
  )
}
