'use client'

import { useActionState, useState, useTransition, useRef } from 'react'
import { useFormStatus } from 'react-dom'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { saveClientContextAction } from '@/lib/actions/client-context'
import type { CreativeType, Objective, VideoVariation, StaticVariation } from '@/lib/ai/copies'
import {
  Check, ChevronDown, ChevronUp, Clock, Copy, Edit2, Film, Image, Loader2,
  RefreshCw, Sparkles, X,
} from 'lucide-react'
import { formatDate } from '@/lib/utils'

// ─── Types ────────────────────────────────────────────────────────────────────

interface ClientContext {
  niche: string | null
  product: string | null
  target_audience: string | null
  tone_of_voice: string | null
  differentials: string | null
}

interface CopyGeneration {
  id: string
  creative_type: string
  objective: string
  variations: unknown
  created_at: string
  input_tokens: number | null
  output_tokens: number | null
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const OBJECTIVE_LABELS: Record<string, string> = {
  conversion: 'Conversão',
  leads: 'Leads',
  traffic: 'Tráfego',
  engagement: 'Engajamento',
}

function isVideoVariation(v: unknown): v is VideoVariation {
  return typeof v === 'object' && v !== null && 'hook' in v
}

function isStaticVariation(v: unknown): v is StaticVariation {
  return typeof v === 'object' && v !== null && 'headline' in v
}

function parseVariations(raw: unknown): (VideoVariation | StaticVariation)[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(v => isVideoVariation(v) || isStaticVariation(v)) as (VideoVariation | StaticVariation)[]
}

// ─── Copy card ────────────────────────────────────────────────────────────────

function CopyTextButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  async function handleCopy() {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <button
      onClick={handleCopy}
      className="p-1 rounded text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
      title="Copiar"
    >
      {copied ? <Check className="h-3 w-3 text-success-500" /> : <Copy className="h-3 w-3" />}
    </button>
  )
}

function VideoCard({ v, index }: { v: VideoVariation; index: number }) {
  const full = `🎬 GANCHO:\n${v.hook}\n\n📝 DESENVOLVIMENTO:\n${v.development}\n\n📣 CTA:\n${v.cta}`
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Variação {index + 1}</span>
        <CopyTextButton text={full} />
      </div>
      <div className="space-y-2.5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-600 mb-0.5">Gancho</p>
          <p className="text-sm text-zinc-900 font-medium leading-snug">{v.hook}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-0.5">Desenvolvimento</p>
          <p className="text-sm text-zinc-700 leading-relaxed">{v.development}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-success-600 mb-0.5">CTA</p>
          <p className="text-sm font-semibold text-success-700">{v.cta}</p>
        </div>
      </div>
    </div>
  )
}

function StaticCard({ v, index }: { v: StaticVariation; index: number }) {
  const full = `📌 HEADLINE:\n${v.headline}\n\n📝 TEXTO:\n${v.body}\n\n📣 CTA:\n${v.cta}`
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Variação {index + 1}</span>
        <CopyTextButton text={full} />
      </div>
      <div className="space-y-2.5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-600 mb-0.5">Headline</p>
          <p className="text-sm text-zinc-900 font-bold leading-snug">{v.headline}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-0.5">Texto principal</p>
          <p className="text-sm text-zinc-700 leading-relaxed">{v.body}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-success-600 mb-0.5">CTA</p>
          <p className="text-sm font-semibold text-success-700">{v.cta}</p>
        </div>
      </div>
    </div>
  )
}

// ─── Context form ─────────────────────────────────────────────────────────────

function ContextSaveButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" size="sm" disabled={pending}>
      {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      Salvar contexto
    </Button>
  )
}

function ContextForm({
  clientId,
  workspaceId,
  initial,
  onSaved,
}: {
  clientId: string
  workspaceId: string
  initial: ClientContext | null
  onSaved: () => void
}) {
  const [state, action] = useActionState(saveClientContextAction, null)

  if (state?.success) {
    onSaved()
    return null
  }

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="clientId" value={clientId} />
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="isUpdate" value={initial ? 'true' : 'false'} />

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-zinc-600 block mb-1">Nicho de mercado</label>
          <input name="niche" defaultValue={initial?.niche ?? ''} placeholder="ex: ecommerce de moda feminina"
            className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20" />
        </div>
        <div>
          <label className="text-xs font-medium text-zinc-600 block mb-1">Produto / Serviço</label>
          <input name="product" defaultValue={initial?.product ?? ''} placeholder="ex: vestidos de festa online"
            className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20" />
        </div>
      </div>

      <div>
        <label className="text-xs font-medium text-zinc-600 block mb-1">Público-alvo</label>
        <input name="targetAudience" defaultValue={initial?.target_audience ?? ''} placeholder="ex: mulheres 25-45 anos, classe B/C, Rio de Janeiro"
          className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-zinc-600 block mb-1">Tom de voz</label>
          <input name="toneOfVoice" defaultValue={initial?.tone_of_voice ?? ''} placeholder="ex: descontraído, próximo, empolgante"
            className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20" />
        </div>
        <div>
          <label className="text-xs font-medium text-zinc-600 block mb-1">Diferenciais</label>
          <input name="differentials" defaultValue={initial?.differentials ?? ''} placeholder="ex: frete grátis, entrega em 24h, tamanhos P-EG"
            className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20" />
        </div>
      </div>

      {state?.error && <p className="text-xs text-danger-600">{state.error}</p>}

      <div className="flex justify-end">
        <ContextSaveButton />
      </div>
    </form>
  )
}

// ─── History item ─────────────────────────────────────────────────────────────

function HistoryItem({ gen }: { gen: CopyGeneration }) {
  const [open, setOpen] = useState(false)
  const variations = parseVariations(gen.variations)
  const isVideo = gen.creative_type === 'video'

  return (
    <div className="rounded-lg border border-zinc-200 bg-white overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-zinc-50 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          {isVideo
            ? <Film className="h-3.5 w-3.5 text-brand-500 shrink-0" />
            : <Image className="h-3.5 w-3.5 text-info-500 shrink-0" />
          }
          <span className="text-sm font-medium text-zinc-900">
            {isVideo ? 'Vídeo' : 'Estático'} · {OBJECTIVE_LABELS[gen.objective] ?? gen.objective}
          </span>
          <Badge variant="default">{variations.length} variações</Badge>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-zinc-400">{formatDate(gen.created_at)}</span>
          {open ? <ChevronUp className="h-3.5 w-3.5 text-zinc-400" /> : <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />}
        </div>
      </button>

      {open && (
        <div className="border-t border-zinc-100 p-4 grid gap-3 sm:grid-cols-3">
          {variations.map((v, i) =>
            isVideoVariation(v)
              ? <VideoCard key={i} v={v} index={i} />
              : isStaticVariation(v)
              ? <StaticCard key={i} v={v} index={i} />
              : null
          )}
        </div>
      )}
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export function CopySection({
  clientId,
  workspaceId,
  initialContext,
  initialHistory,
}: {
  clientId: string
  workspaceId: string
  initialContext: ClientContext | null
  initialHistory: CopyGeneration[]
}) {
  const [context, setContext] = useState<ClientContext | null>(initialContext)
  const [showContextForm, setShowContextForm] = useState(!initialContext)
  const [creativeType, setCreativeType] = useState<CreativeType>('static')
  const [objective, setObjective] = useState<Objective>('conversion')
  const [isGenerating, setIsGenerating] = useState(false)
  const [streamingText, setStreamingText] = useState('')
  const [currentVariations, setCurrentVariations] = useState<(VideoVariation | StaticVariation)[] | null>(null)
  const [currentType, setCurrentType] = useState<CreativeType>('static')
  const [error, setError] = useState('')
  const [history, setHistory] = useState<CopyGeneration[]>(initialHistory)

  async function handleGenerate() {
    setIsGenerating(true)
    setStreamingText('')
    setCurrentVariations(null)
    setError('')
    const typeForDisplay = creativeType

    try {
      const res = await fetch('/api/ai/copies/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, workspaceId, creativeType, objective }),
      })

      if (!res.ok) throw new Error('Falha ao conectar com a API')

      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let full = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        full += decoder.decode(value, { stream: true })
        setStreamingText(full)
      }

      // Parse final JSON
      try {
        const parsed = JSON.parse(full) as { variations?: unknown[]; error?: string }
        if (parsed.error) throw new Error(parsed.error)
        const vars = parseVariations(parsed.variations ?? [])
        setCurrentVariations(vars)
        setCurrentType(typeForDisplay)
        setStreamingText('')

        // Add to history (without id yet — reload will fix)
        const tempEntry: CopyGeneration = {
          id: `local-${Date.now()}`,
          creative_type: typeForDisplay,
          objective,
          variations: parsed.variations ?? [],
          created_at: new Date().toISOString(),
          input_tokens: null,
          output_tokens: null,
        }
        setHistory(prev => [tempEntry, ...prev])
      } catch {
        setError('Erro ao interpretar resposta da IA. Tente novamente.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro desconhecido')
    } finally {
      setIsGenerating(false)
      setStreamingText('')
    }
  }

  const hasContext = !!(context?.niche || context?.product || context?.target_audience)

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-brand-500" />
          <h3 className="text-sm font-semibold text-zinc-900">Gerador de Copies</h3>
        </div>
        <button
          onClick={() => setShowContextForm(v => !v)}
          className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-700 transition-colors"
        >
          <Edit2 className="h-3 w-3" />
          {hasContext ? 'Editar contexto' : 'Adicionar contexto'}
        </button>
      </div>

      {/* Context form */}
      {showContextForm && (
        <div className="rounded-lg border border-brand-100 bg-brand-50/40 p-4">
          <p className="text-xs text-zinc-500 mb-3">
            Adicione o contexto do negócio para que a IA gere copies mais relevantes.
          </p>
          <ContextForm
            clientId={clientId}
            workspaceId={workspaceId}
            initial={context}
            onSaved={() => setShowContextForm(false)}
          />
        </div>
      )}

      {/* Context summary (when closed) */}
      {hasContext && !showContextForm && (
        <div className="flex flex-wrap gap-2">
          {context?.niche && <ContextChip label="Nicho" value={context.niche} />}
          {context?.product && <ContextChip label="Produto" value={context.product} />}
          {context?.target_audience && <ContextChip label="Público" value={context.target_audience} />}
          {context?.tone_of_voice && <ContextChip label="Tom" value={context.tone_of_voice} />}
        </div>
      )}

      {/* Generator controls */}
      <div className="rounded-lg border border-zinc-200 bg-white p-4 space-y-4">
        {/* Creative type */}
        <div>
          <p className="text-xs font-medium text-zinc-600 mb-2">Tipo de criativo</p>
          <div className="flex gap-2">
            <TypeButton
              active={creativeType === 'static'}
              onClick={() => setCreativeType('static')}
              icon={<Image className="h-4 w-4" />}
              label="Estático"
              sublabel="Imagem / Carrossel"
            />
            <TypeButton
              active={creativeType === 'video'}
              onClick={() => setCreativeType('video')}
              icon={<Film className="h-4 w-4" />}
              label="Vídeo"
              sublabel="Reels / Stories"
            />
          </div>
        </div>

        {/* Objective */}
        <div>
          <p className="text-xs font-medium text-zinc-600 mb-2">Objetivo</p>
          <div className="flex flex-wrap gap-2">
            {(['conversion', 'leads', 'traffic', 'engagement'] as Objective[]).map(obj => (
              <button
                key={obj}
                onClick={() => setObjective(obj)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  objective === obj
                    ? 'bg-brand-600 text-white'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                }`}
              >
                {OBJECTIVE_LABELS[obj]}
              </button>
            ))}
          </div>
        </div>

        <Button
          onClick={handleGenerate}
          disabled={isGenerating}
          className="w-full"
          size="sm"
        >
          {isGenerating
            ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Gerando copies…</>
            : currentVariations
            ? <><RefreshCw className="h-3.5 w-3.5" /> Regenerar variações</>
            : <><Sparkles className="h-3.5 w-3.5" /> Gerar 3 variações</>
          }
        </Button>

        {error && <p className="text-xs text-danger-600">{error}</p>}

        {/* Streaming indicator */}
        {isGenerating && streamingText && (
          <div className="rounded-md bg-zinc-50 border border-zinc-100 p-3">
            <p className="text-xs text-zinc-400 mb-1">Gerando…</p>
            <pre className="text-xs text-zinc-600 whitespace-pre-wrap overflow-hidden max-h-24 font-mono">
              {streamingText}
            </pre>
          </div>
        )}
      </div>

      {/* Current result */}
      {currentVariations && currentVariations.length > 0 && !isGenerating && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            {currentType === 'video'
              ? <Film className="h-3.5 w-3.5 text-brand-500" />
              : <Image className="h-3.5 w-3.5 text-info-500" />
            }
            <span className="text-xs font-semibold text-zinc-700">
              {currentType === 'video' ? 'Roteiros de vídeo' : 'Copies estáticos'} — {OBJECTIVE_LABELS[objective]}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {currentVariations.map((v, i) =>
              isVideoVariation(v)
                ? <VideoCard key={i} v={v} index={i} />
                : isStaticVariation(v)
                ? <StaticCard key={i} v={v} index={i} />
                : null
            )}
          </div>
        </div>
      )}

      {/* History */}
      {history.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-2 flex items-center gap-1.5">
            <Clock className="h-3 w-3" /> Histórico
          </p>
          <div className="space-y-2">
            {history.map(gen => (
              <HistoryItem key={gen.id} gen={gen} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function TypeButton({
  active, onClick, icon, label, sublabel,
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
  sublabel: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2.5 flex-1 rounded-lg border px-3 py-2.5 text-left transition-colors ${
        active
          ? 'border-brand-500 bg-brand-50 text-brand-700'
          : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300'
      }`}
    >
      <span className={active ? 'text-brand-500' : 'text-zinc-400'}>{icon}</span>
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs opacity-70">{sublabel}</p>
      </div>
    </button>
  )
}

function ContextChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-600">
      <span className="font-medium text-zinc-400">{label}:</span>
      <span className="truncate max-w-32">{value}</span>
    </span>
  )
}
