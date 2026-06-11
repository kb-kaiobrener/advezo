import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Calendar, ChevronRight, FileText, TrendingUp } from 'lucide-react'
import type { Metadata } from 'next'
import type { ReportMetrics } from '@/lib/reports/generate'

export const metadata: Metadata = { title: 'Meus Relatórios — Advezo' }

function fmtCurrency(n: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n)
}

const PLATFORM_LABELS: Record<string, string> = { meta: 'Meta Ads', google: 'Google Ads' }

export default async function ClientReportsPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: clientRecord } = await supabase
    .from('clients')
    .select('id, name')
    .eq('auth_user_id', user.id)
    .single()

  if (!clientRecord) {
    return (
      <div className="p-6">
        <div className="max-w-2xl mx-auto rounded-lg border border-zinc-200 bg-white p-8 text-center">
          <h1 className="text-lg font-semibold text-zinc-900">Acesso não autorizado</h1>
          <p className="mt-2 text-sm text-zinc-500">Sua conta não está vinculada a nenhum cliente.</p>
        </div>
      </div>
    )
  }

  const { data: reports } = await supabase
    .from('reports')
    .select('id, title, period_start, period_end, platforms, published_at, metrics_snapshot')
    .eq('client_id', clientRecord.id)
    .eq('status', 'published')
    .order('published_at', { ascending: false })

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-xl font-semibold text-zinc-900">Olá, {clientRecord.name}</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          {reports?.length
            ? `Você tem ${reports.length} relatório${reports.length !== 1 ? 's' : ''} disponíve${reports.length !== 1 ? 'is' : 'l'}.`
            : 'Nenhum relatório publicado ainda.'}
        </p>
      </div>

      {!reports?.length ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-12 text-center shadow-xs">
          <FileText className="h-10 w-10 text-zinc-200 mx-auto mb-4" />
          <p className="text-sm font-medium text-zinc-500">Nenhum relatório disponível</p>
          <p className="text-xs text-zinc-400 mt-1">Seus relatórios aparecerão aqui quando forem publicados.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map(r => {
            const metrics = r.metrics_snapshot as unknown as ReportMetrics | null
            const totalSpend = metrics?.summary.spend ?? 0
            const platforms = (r.platforms ?? []) as string[]

            return (
              <Link
                key={r.id}
                href={`/client/reports/${r.id}`}
                className="group flex items-center gap-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-xs hover:border-brand-300 hover:shadow-sm transition-all"
              >
                {/* Icon */}
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                  <TrendingUp className="h-5 w-5" />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-zinc-900 truncate group-hover:text-brand-600 transition-colors">
                    {r.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 mt-1">
                    <span className="flex items-center gap-1 text-xs text-zinc-400">
                      <Calendar className="h-3 w-3" />
                      {r.period_start} → {r.period_end}
                    </span>
                    {platforms.length > 0 && (
                      <span className="text-xs text-zinc-400">
                        {platforms.map(p => PLATFORM_LABELS[p] ?? p).join(' · ')}
                      </span>
                    )}
                    {totalSpend > 0 && (
                      <span className="text-xs font-medium text-zinc-600">
                        {fmtCurrency(totalSpend)} investido
                      </span>
                    )}
                  </div>
                </div>

                {/* Right side */}
                <div className="flex items-center gap-3 shrink-0">
                  {r.published_at && (
                    <span className="hidden sm:block text-xs text-zinc-400">
                      {new Date(r.published_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </span>
                  )}
                  <Badge variant="active">Publicado</Badge>
                  <ChevronRight className="h-4 w-4 text-zinc-300 group-hover:text-brand-400 transition-colors" />
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
