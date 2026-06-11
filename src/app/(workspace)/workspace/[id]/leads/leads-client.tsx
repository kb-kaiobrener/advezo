'use client'

import { useState, useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { CheckCircle2, Clock, Globe, MousePointerClick, Search, TrendingUp } from 'lucide-react'
import { formatDate } from '@/lib/utils'

interface LeadEvent {
  id: string
  link_id: string | null
  client_id: string | null
  source: string
  utm_source: string | null
  utm_medium: string | null
  utm_campaign: string | null
  utm_content: string | null
  ctwa_clid: string | null
  fbclid: string | null
  gclid: string | null
  conversions_api_sent_at: string | null
  created_at: string
}

interface Client {
  id: string
  name: string
}

interface Stats {
  total: number
  fromMeta: number
  fromGoogle: number
  fromOther: number
  withCapi: number
}

export function LeadsClient({
  workspaceId,
  events,
  clients,
  stats,
}: {
  workspaceId: string
  events: LeadEvent[]
  clients: Client[]
  stats: Stats
}) {
  const [search, setSearch] = useState('')
  const [sourceFilter, setSourceFilter] = useState<string>('all')
  const [clientFilter, setClientFilter] = useState<string>('all')

  const filtered = useMemo(() => {
    return events.filter(e => {
      if (sourceFilter !== 'all' && e.source !== sourceFilter) return false
      if (clientFilter !== 'all' && e.client_id !== clientFilter) return false
      if (search) {
        const q = search.toLowerCase()
        const haystack = [e.utm_campaign, e.utm_content, e.utm_source, e.ctwa_clid, e.fbclid].join(' ').toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [events, search, sourceFilter, clientFilter])

  const clientById = useMemo(() => Object.fromEntries(clients.map(c => [c.id, c.name])), [clients])

  return (
    <div className="space-y-6">
      {/* Stats cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total de leads" value={stats.total} icon={<TrendingUp className="h-4 w-4 text-brand-500" />} />
        <StatCard label="Meta Ads" value={stats.fromMeta} icon={<MousePointerClick className="h-4 w-4 text-info-500" />} />
        <StatCard label="Google Ads" value={stats.fromGoogle} icon={<Globe className="h-4 w-4 text-success-500" />} />
        <StatCard label="Pixel enviado" value={stats.withCapi} icon={<CheckCircle2 className="h-4 w-4 text-success-500" />} />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-40">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por campanha, conteúdo…"
            className="w-full pl-8 pr-3 py-1.5 text-sm rounded-md border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
        <select
          value={sourceFilter}
          onChange={e => setSourceFilter(e.target.value)}
          className="text-sm rounded-md border border-zinc-200 px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        >
          <option value="all">Todas as origens</option>
          <option value="meta">Meta Ads</option>
          <option value="google">Google Ads</option>
          <option value="other">Outras</option>
        </select>
        {clients.length > 0 && (
          <select
            value={clientFilter}
            onChange={e => setClientFilter(e.target.value)}
            className="text-sm rounded-md border border-zinc-200 px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="all">Todos os clientes</option>
            {clients.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white px-6 py-12 text-center">
          <TrendingUp className="mx-auto h-10 w-10 text-zinc-200 mb-3" />
          <p className="text-sm font-medium text-zinc-500">Nenhum lead encontrado</p>
          <p className="text-xs text-zinc-400 mt-1">
            Crie links de rastreamento na página de cada cliente para começar a capturar leads.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50">
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500 whitespace-nowrap">Data</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">Cliente</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">Origem</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">Campanha</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">Tipo</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500 whitespace-nowrap">Pixel</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50">
                {filtered.map(e => (
                  <tr key={e.id} className="hover:bg-zinc-50/50">
                    <td className="px-4 py-3 text-xs text-zinc-500 whitespace-nowrap">
                      {formatDate(e.created_at)}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-700">
                      {e.client_id ? (clientById[e.client_id] ?? <span className="text-zinc-400">—</span>) : <span className="text-zinc-400">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <SourceBadge source={e.source} />
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-700 max-w-40 truncate">
                      {e.utm_campaign ?? <span className="text-zinc-300">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      {e.ctwa_clid ? (
                        <Badge variant="info">CTWA</Badge>
                      ) : e.fbclid ? (
                        <Badge variant="default">fbclid</Badge>
                      ) : e.gclid ? (
                        <Badge variant="default">gclid</Badge>
                      ) : (
                        <Badge variant="default">Link</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {e.conversions_api_sent_at ? (
                        <span className="flex items-center gap-1 text-xs text-success-600">
                          <CheckCircle2 className="h-3 w-3" />
                          Enviado
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-xs text-zinc-400">
                          <Clock className="h-3 w-3" />
                          Pendente
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-zinc-100 px-4 py-2 text-xs text-zinc-400">
            {filtered.length} lead{filtered.length !== 1 ? 's' : ''} exibido{filtered.length !== 1 ? 's' : ''}
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-zinc-500">{label}</span>
        {icon}
      </div>
      <p className="text-2xl font-semibold text-zinc-900">{value.toLocaleString('pt-BR')}</p>
    </div>
  )
}

function SourceBadge({ source }: { source: string }) {
  if (source === 'meta') return <Badge variant="info">Meta Ads</Badge>
  if (source === 'google') return <Badge variant="active">Google Ads</Badge>
  return <Badge variant="default">Outros</Badge>
}
