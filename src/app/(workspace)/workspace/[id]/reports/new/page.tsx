'use client'

import { useState, useActionState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ArrowLeft, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { createReportAction } from '@/lib/actions/reports'
import { useEffect } from 'react'

const PRESET_PERIODS = [
  { label: 'Este mês', getValue: () => {
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth(), 1)
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    return { start: fmt(start), end: fmt(end) }
  }},
  { label: 'Mês anterior', getValue: () => {
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const end = new Date(now.getFullYear(), now.getMonth(), 0)
    return { start: fmt(start), end: fmt(end) }
  }},
  { label: 'Últimos 7 dias', getValue: () => {
    const end = new Date()
    const start = new Date()
    start.setDate(start.getDate() - 6)
    return { start: fmt(start), end: fmt(end) }
  }},
  { label: 'Últimos 30 dias', getValue: () => {
    const end = new Date()
    const start = new Date()
    start.setDate(start.getDate() - 29)
    return { start: fmt(start), end: fmt(end) }
  }},
]

function fmt(d: Date): string {
  return d.toISOString().split('T')[0]
}

// Note: this page fetches clients client-side to avoid server/client boundary issues
// with the form. If preferred, convert to a Server Component wrapper.
export default function NewReportPage() {
  const params = useParams<{ id: string }>()
  const workspaceId = params.id
  const router = useRouter()

  const [clients, setClients] = useState<{ id: string; name: string }[]>([])
  const [periodStart, setPeriodStart] = useState('')
  const [periodEnd, setPeriodEnd] = useState('')
  const [platforms, setPlatforms] = useState<string[]>([])

  const [state, formAction, isPending] = useActionState(createReportAction, null)

  useEffect(() => {
    fetch(`/api/workspace/${workspaceId}/clients`)
      .then(r => r.json())
      .then(d => setClients(d.clients ?? []))
      .catch(() => {})
  }, [workspaceId])

  useEffect(() => {
    if (state?.success && state.reportId) {
      router.push(`/workspace/${workspaceId}/reports/${state.reportId}`)
    }
  }, [state, workspaceId, router])

  function applyPreset(preset: typeof PRESET_PERIODS[0]) {
    const { start, end } = preset.getValue()
    setPeriodStart(start)
    setPeriodEnd(end)
  }

  function togglePlatform(p: string) {
    setPlatforms(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p])
  }

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href={`/workspace/${workspaceId}/reports`} className="text-zinc-400 hover:text-zinc-600 transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-xl font-semibold text-zinc-900">Novo relatório</h1>
          <p className="text-sm text-zinc-500 mt-0.5">Gere um relatório consolidado de desempenho por cliente</p>
        </div>
      </div>

      <form action={formAction} className="space-y-5">
        <input type="hidden" name="workspaceId" value={workspaceId} />

        {/* Client */}
        <div className="space-y-1.5">
          <Label htmlFor="clientId">Cliente</Label>
          <select
            id="clientId"
            name="clientId"
            required
            className="w-full border border-zinc-200 rounded-md px-3 py-2 text-sm bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="">Selecione um cliente</option>
            {clients.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        {/* Title */}
        <div className="space-y-1.5">
          <Label htmlFor="title">Título do relatório</Label>
          <Input
            id="title"
            name="title"
            placeholder="Ex: Relatório de desempenho — Maio 2025"
            required
            minLength={2}
            maxLength={120}
          />
        </div>

        {/* Period */}
        <div className="space-y-1.5">
          <Label>Período</Label>
          <div className="flex flex-wrap gap-2 mb-2">
            {PRESET_PERIODS.map(p => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p)}
                className="px-3 py-1 text-xs border border-zinc-200 rounded-full hover:border-brand-400 hover:text-brand-600 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="periodStart" className="text-xs text-zinc-500">Início</Label>
              <Input
                id="periodStart"
                name="periodStart"
                type="date"
                required
                value={periodStart}
                onChange={e => setPeriodStart(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="periodEnd" className="text-xs text-zinc-500">Fim</Label>
              <Input
                id="periodEnd"
                name="periodEnd"
                type="date"
                required
                value={periodEnd}
                onChange={e => setPeriodEnd(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Platforms */}
        <div className="space-y-1.5">
          <Label>Plataformas</Label>
          <p className="text-xs text-zinc-400">Deixe em branco para incluir todas as plataformas</p>
          <div className="flex gap-3">
            {['meta', 'google'].map(p => {
              const selected = platforms.includes(p)
              return (
                <label
                  key={p}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border cursor-pointer transition-colors ${
                    selected ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    name="platforms"
                    value={p}
                    checked={selected}
                    onChange={() => togglePlatform(p)}
                    className="sr-only"
                  />
                  <span className="text-sm font-medium capitalize">{p === 'meta' ? 'Meta Ads' : 'Google Ads'}</span>
                </label>
              )
            })}
          </div>
        </div>

        {state?.error && (
          <p className="text-sm text-danger-600 bg-danger-50 border border-danger-200 rounded-md px-3 py-2">
            {state.error}
          </p>
        )}

        <div className="flex gap-3 pt-2">
          <Button type="submit" disabled={isPending} className="min-w-[140px]">
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                Gerando...
              </>
            ) : 'Gerar relatório'}
          </Button>
          <Button type="button" variant="secondary" asChild>
            <Link href={`/workspace/${workspaceId}/reports`}>Cancelar</Link>
          </Button>
        </div>
      </form>
    </div>
  )
}
