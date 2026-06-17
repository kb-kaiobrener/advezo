import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Users, Link2, ArrowLeft, UserCog } from 'lucide-react'
import Link from 'next/link'
import { formatDate } from '@/lib/utils'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Detalhe do Workspace' }

const ROLE_LABEL: Record<string, string> = {
  super_admin: 'Super Admin',
  owner:       'Gestor',
  client:      'Cliente',
}

export default async function WorkspaceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const [wsResult, clientsResult, membersResult, accountsResult] = await Promise.all([
    supabase
      .from('workspaces')
      .select('id, name, status, created_at')
      .eq('id', id)
      .single(),
    supabase
      .from('clients')
      .select('id, name, email, status, platforms, created_at')
      .eq('workspace_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('workspace_members')
      .select('id, user_id, role, created_at')
      .eq('workspace_id', id)
      .order('role', { ascending: true }),
    supabase
      .from('ad_accounts')
      .select('id, client_id, platform, status')
      .eq('workspace_id', id),
  ])

  if (!wsResult.data) notFound()

  const workspace = wsResult.data
  const clients   = clientsResult.data ?? []
  const members   = membersResult.data ?? []
  const accounts  = accountsResult.data ?? []

  const accountsByClient = accounts.reduce<Record<string, number>>((acc, a) => {
    acc[a.client_id] = (acc[a.client_id] ?? 0) + 1
    return acc
  }, {})

  const activeClients = clients.filter((c) => c.status === 'active').length

  return (
    <div className="p-6 space-y-6">
      {/* Back + header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/dashboard/workspaces">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-100 text-xs font-bold text-brand-700">
                {workspace.name.slice(0, 2).toUpperCase()}
              </span>
              <h1 className="text-lg font-semibold text-zinc-900">{workspace.name}</h1>
              <Badge
                variant={workspace.status === 'active' ? 'active' : 'archived'}
                dot
              >
                {workspace.status === 'active' ? 'Ativo' : 'Arquivado'}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-zinc-400 ml-11">
              Criado em {formatDate(workspace.created_at)}
            </p>
          </div>
        </div>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">Clientes</p>
                <p className="mt-1.5 text-3xl font-semibold font-mono text-zinc-900">{clients.length}</p>
                <p className="mt-1 text-xs text-zinc-400">{activeClients} ativos</p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100">
                <Users className="h-4 w-4 text-zinc-500" />
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">Contas de Anúncio</p>
                <p className="mt-1.5 text-3xl font-semibold font-mono text-zinc-900">{accounts.length}</p>
                <p className="mt-1 text-xs text-zinc-400">
                  {accounts.filter((a) => a.status === 'active').length} ativas
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100">
                <Link2 className="h-4 w-4 text-zinc-500" />
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">Membros</p>
                <p className="mt-1.5 text-3xl font-semibold font-mono text-zinc-900">{members.length}</p>
                <p className="mt-1 text-xs text-zinc-400">gestores e clientes</p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100">
                <UserCog className="h-4 w-4 text-zinc-500" />
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Clients table */}
      <Card>
        <CardHeader>
          <CardTitle>Clientes</CardTitle>
          <Button size="sm" variant="secondary" asChild>
            <Link href={`/workspace/${id}/clients`}>Ver no workspace</Link>
          </Button>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50/50">
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Cliente
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Plataformas
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Contas
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Status
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Criado em
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {clients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center">
                    <Users className="mx-auto h-10 w-10 text-zinc-200 mb-2" />
                    <p className="text-sm font-medium text-zinc-500">Nenhum cliente ainda.</p>
                    <p className="text-xs text-zinc-400 mt-1">Clientes serão listados aqui após serem criados no workspace.</p>
                  </td>
                </tr>
              ) : (
                clients.map((client) => (
                  <tr key={client.id} className="hover:bg-zinc-50/50 transition-colors">
                    <td className="px-5 py-3.5">
                      <div>
                        <p className="text-sm font-medium text-zinc-800">{client.name}</p>
                        <p className="text-xs text-zinc-400">{client.email}</p>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex gap-1 flex-wrap">
                        {client.platforms.length === 0 ? (
                          <span className="text-xs text-zinc-400">—</span>
                        ) : (
                          client.platforms.map((p) => (
                            <Badge key={p} variant="default">
                              {p === 'meta' ? 'Meta' : p === 'google' ? 'Google' : p}
                            </Badge>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-sm text-zinc-600">
                        {accountsByClient[client.id] ?? 0}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant={client.status === 'active' ? 'active' : 'archived'}
                        dot
                      >
                        {client.status === 'active' ? 'Ativo' : 'Arquivado'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-sm text-zinc-500">
                      {formatDate(client.created_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Members */}
      <Card>
        <CardHeader>
          <CardTitle>Membros do Workspace</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50/50">
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  ID do usuário
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Função
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Membro desde
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {members.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-5 py-8 text-center">
                    <p className="text-sm text-zinc-400">Nenhum membro.</p>
                  </td>
                </tr>
              ) : (
                members.map((m) => (
                  <tr key={m.id} className="hover:bg-zinc-50/50 transition-colors">
                    <td className="px-5 py-3.5">
                      <span className="font-mono text-xs text-zinc-500">{m.user_id}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant={
                          m.role === 'super_admin' ? 'brand'
                          : m.role === 'owner' ? 'info'
                          : 'default'
                        }
                      >
                        {ROLE_LABEL[m.role] ?? m.role}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-sm text-zinc-500">
                      {formatDate(m.created_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
