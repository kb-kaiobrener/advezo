'use client'

import { useState, useTransition, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  ArrowLeft, ArrowRight, Check, ChevronRight, Loader2,
  Megaphone, Target, Image as ImageIcon, Eye, Upload, X,
  Globe, Search,
} from 'lucide-react'
import { saveCampaignDraftAction, publishCampaignAction } from '@/lib/actions/campaign-submissions'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface UploadedCreative {
  storagePath: string
  fileName: string
  fileType: 'image' | 'video'
  mimeType: string
  fileSizeBytes: number
  previewUrl?: string
}

export interface WizardConfig {
  // Step 1
  clientId: string
  adAccountId: string
  platform: 'meta' | 'google'
  // Step 2
  campaignName: string
  metaObjective: string
  metaOptimizationGoal: string
  googleChannelType: string
  budgetType: 'daily' | 'lifetime'
  budgetAmount: string
  startDate: string
  endDate: string
  metaPageId: string
  // Step 3
  countries: string[]
  gender: 'ALL' | 'MALE' | 'FEMALE'
  ageMin: string
  ageMax: string
  interests: string
  keywords: string
  keywordMatchType: 'BROAD' | 'PHRASE' | 'EXACT'
  // Step 4
  creatives: UploadedCreative[]
  adHeadlines: string[]
  adDescriptions: string[]
  adBody: string
  destinationUrl: string
}

const DEFAULT_STATE: WizardConfig = {
  clientId: '',
  adAccountId: '',
  platform: 'meta',
  campaignName: '',
  metaObjective: 'OUTCOME_TRAFFIC',
  metaOptimizationGoal: 'LINK_CLICKS',
  googleChannelType: 'SEARCH',
  budgetType: 'daily',
  budgetAmount: '',
  startDate: '',
  endDate: '',
  metaPageId: '',
  countries: ['BR'],
  gender: 'ALL',
  ageMin: '18',
  ageMax: '65',
  interests: '',
  keywords: '',
  keywordMatchType: 'BROAD',
  creatives: [],
  adHeadlines: ['', '', ''],
  adDescriptions: ['', ''],
  adBody: '',
  destinationUrl: '',
}

const META_OBJECTIVES = [
  { value: 'OUTCOME_AWARENESS',   label: 'Reconhecimento' },
  { value: 'OUTCOME_TRAFFIC',     label: 'Tráfego' },
  { value: 'OUTCOME_ENGAGEMENT',  label: 'Engajamento' },
  { value: 'OUTCOME_LEADS',       label: 'Captação de leads' },
  { value: 'OUTCOME_SALES',       label: 'Vendas' },
]

const META_OPTIMIZATION_GOALS: Record<string, { value: string; label: string }[]> = {
  OUTCOME_AWARENESS:  [{ value: 'REACH', label: 'Alcance' }, { value: 'IMPRESSIONS', label: 'Impressões' }],
  OUTCOME_TRAFFIC:    [{ value: 'LINK_CLICKS', label: 'Cliques no link' }, { value: 'LANDING_PAGE_VIEWS', label: 'Visualizações de página' }],
  OUTCOME_ENGAGEMENT: [{ value: 'POST_ENGAGEMENT', label: 'Engajamento no post' }],
  OUTCOME_LEADS:      [{ value: 'LEAD_GENERATION', label: 'Geração de leads' }],
  OUTCOME_SALES:      [{ value: 'CONVERSIONS', label: 'Conversões' }, { value: 'VALUE', label: 'Valor de conversão' }],
}

const GOOGLE_CHANNELS = [
  { value: 'SEARCH',  label: 'Pesquisa', icon: '🔍' },
  { value: 'DISPLAY', label: 'Display',  icon: '🖼️' },
  { value: 'VIDEO',   label: 'Vídeo',    icon: '▶️' },
]

const STEP_LABELS = ['Cliente & Plataforma', 'Configurações', 'Público', 'Criativos', 'Revisão']

// ─── Step indicator ───────────────────────────────────────────────────────────

function StepIndicator({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: total }).map((_, i) => {
        const step = i + 1
        const done = step < current
        const active = step === current
        return (
          <div key={step} className="flex items-center gap-1">
            <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
              done ? 'bg-brand-600 text-white'
              : active ? 'bg-brand-50 text-brand-700 border-2 border-brand-500'
              : 'bg-zinc-100 text-zinc-400'
            }`}>
              {done ? <Check className="h-3.5 w-3.5" /> : step}
            </div>
            {i < total - 1 && <div className={`h-px w-6 ${done ? 'bg-brand-400' : 'bg-zinc-200'}`} />}
          </div>
        )
      })}
      <span className="ml-2 text-xs text-zinc-500">
        {STEP_LABELS[current - 1]}
      </span>
    </div>
  )
}

// ─── Field helpers ────────────────────────────────────────────────────────────

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium">{label}</Label>
      {children}
      {hint && <p className="text-xs text-zinc-400">{hint}</p>}
    </div>
  )
}

function Select({ value, onChange, children, className }: {
  value: string; onChange: (v: string) => void
  children: React.ReactNode; className?: string
}) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className={`w-full border border-zinc-200 rounded-md px-3 py-2 text-sm bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-brand-500 ${className ?? ''}`}
    >
      {children}
    </select>
  )
}

// ─── Step 1: Client + Account + Platform ─────────────────────────────────────

function Step1({
  data, onChange, clients, adAccounts,
}: {
  data: WizardConfig
  onChange: (patch: Partial<WizardConfig>) => void
  clients: { id: string; name: string }[]
  adAccounts: { id: string; platform: string; account_name: string | null; external_account_id: string; client_id: string }[]
}) {
  const filteredAccounts = adAccounts.filter(a =>
    !data.clientId || a.client_id === data.clientId
  )
  const platformAccounts = filteredAccounts.filter(a => a.platform === data.platform)

  return (
    <div className="space-y-5">
      <Field label="Cliente">
        <Select value={data.clientId} onChange={v => onChange({ clientId: v, adAccountId: '' })}>
          <option value="">Selecione um cliente</option>
          {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </Field>

      <Field label="Plataforma">
        <div className="grid grid-cols-2 gap-3">
          {(['meta', 'google'] as const).map(p => (
            <button
              key={p}
              type="button"
              onClick={() => onChange({ platform: p, adAccountId: '' })}
              className={`flex items-center gap-3 rounded-lg border p-3.5 transition-colors ${
                data.platform === p
                  ? 'border-brand-500 bg-brand-50 text-brand-700'
                  : 'border-zinc-200 hover:border-zinc-300'
              }`}
            >
              {p === 'meta' ? <MetaIcon /> : <GoogleIcon />}
              <span className="text-sm font-medium">{p === 'meta' ? 'Meta Ads' : 'Google Ads'}</span>
            </button>
          ))}
        </div>
      </Field>

      {data.clientId && (
        <Field label="Conta de anúncios" hint={platformAccounts.length === 0 ? `Nenhuma conta ${data.platform === 'meta' ? 'Meta' : 'Google'} conectada para este cliente` : undefined}>
          <Select value={data.adAccountId} onChange={v => onChange({ adAccountId: v })}>
            <option value="">Selecione uma conta</option>
            {platformAccounts.map(a => (
              <option key={a.id} value={a.id}>
                {a.account_name ?? a.external_account_id}
              </option>
            ))}
          </Select>
        </Field>
      )}
    </div>
  )
}

// ─── Step 2: Campaign config ──────────────────────────────────────────────────

function Step2({ data, onChange }: { data: WizardConfig; onChange: (p: Partial<WizardConfig>) => void }) {
  const optimizationGoals = META_OPTIMIZATION_GOALS[data.metaObjective] ?? []

  return (
    <div className="space-y-5">
      <Field label="Nome da campanha">
        <Input
          value={data.campaignName}
          onChange={e => onChange({ campaignName: e.target.value })}
          placeholder="Ex: Campanha de Lançamento — Junho 2025"
        />
      </Field>

      {data.platform === 'meta' ? (
        <>
          <Field label="Objetivo">
            <Select value={data.metaObjective} onChange={v => onChange({ metaObjective: v, metaOptimizationGoal: META_OPTIMIZATION_GOALS[v]?.[0]?.value ?? '' })}>
              {META_OBJECTIVES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          </Field>
          <Field label="Meta de otimização">
            <Select value={data.metaOptimizationGoal} onChange={v => onChange({ metaOptimizationGoal: v })}>
              {optimizationGoals.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          </Field>
          <Field label="ID da Página do Facebook" hint="Necessário para criar o anúncio. Encontre em Configurações da Página.">
            <Input
              value={data.metaPageId}
              onChange={e => onChange({ metaPageId: e.target.value })}
              placeholder="Ex: 123456789012345"
            />
          </Field>
        </>
      ) : (
        <Field label="Tipo de campanha">
          <div className="grid grid-cols-3 gap-2">
            {GOOGLE_CHANNELS.map(c => (
              <button
                key={c.value}
                type="button"
                onClick={() => onChange({ googleChannelType: c.value })}
                className={`flex flex-col items-center gap-1 rounded-lg border p-3 text-sm transition-colors ${
                  data.googleChannelType === c.value
                    ? 'border-brand-500 bg-brand-50 text-brand-700'
                    : 'border-zinc-200 hover:border-zinc-300'
                }`}
              >
                <span className="text-lg">{c.icon}</span>
                <span className="text-xs font-medium">{c.label}</span>
              </button>
            ))}
          </div>
        </Field>
      )}

      <div className="grid grid-cols-2 gap-4">
        <Field label="Tipo de orçamento">
          <Select value={data.budgetType} onChange={v => onChange({ budgetType: v as 'daily' | 'lifetime' })}>
            <option value="daily">Diário</option>
            <option value="lifetime">Total (por período)</option>
          </Select>
        </Field>
        <Field label="Valor (R$)">
          <Input
            type="number"
            min="1"
            step="0.01"
            value={data.budgetAmount}
            onChange={e => onChange({ budgetAmount: e.target.value })}
            placeholder="Ex: 50.00"
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Início">
          <Input type="date" value={data.startDate} onChange={e => onChange({ startDate: e.target.value })} />
        </Field>
        <Field label="Fim" hint="Opcional">
          <Input type="date" value={data.endDate} onChange={e => onChange({ endDate: e.target.value })} />
        </Field>
      </div>
    </div>
  )
}

// ─── Step 3: Targeting ────────────────────────────────────────────────────────

const COMMON_COUNTRIES = [
  { code: 'BR', label: 'Brasil' },
  { code: 'US', label: 'Estados Unidos' },
  { code: 'PT', label: 'Portugal' },
  { code: 'AR', label: 'Argentina' },
  { code: 'MX', label: 'México' },
  { code: 'CO', label: 'Colômbia' },
]

function Step3({ data, onChange }: { data: WizardConfig; onChange: (p: Partial<WizardConfig>) => void }) {
  function toggleCountry(code: string) {
    const next = data.countries.includes(code)
      ? data.countries.filter(c => c !== code)
      : [...data.countries, code]
    onChange({ countries: next.length > 0 ? next : ['BR'] })
  }

  return (
    <div className="space-y-5">
      <Field label="Países">
        <div className="flex flex-wrap gap-2">
          {COMMON_COUNTRIES.map(c => (
            <button
              key={c.code}
              type="button"
              onClick={() => toggleCountry(c.code)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                data.countries.includes(c.code)
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-300'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </Field>

      {data.platform === 'meta' ? (
        <>
          <div className="grid grid-cols-3 gap-4">
            <Field label="Gênero">
              <Select value={data.gender} onChange={v => onChange({ gender: v as WizardConfig['gender'] })}>
                <option value="ALL">Todos</option>
                <option value="MALE">Masculino</option>
                <option value="FEMALE">Feminino</option>
              </Select>
            </Field>
            <Field label="Idade mín.">
              <Input type="number" min="18" max="65" value={data.ageMin} onChange={e => onChange({ ageMin: e.target.value })} />
            </Field>
            <Field label="Idade máx.">
              <Input type="number" min="18" max="65" value={data.ageMax} onChange={e => onChange({ ageMax: e.target.value })} />
            </Field>
          </div>

          <Field label="Interesses" hint="Opcional — IDs de interesses do Meta separados por vírgula">
            <textarea
              value={data.interests}
              onChange={e => onChange({ interests: e.target.value })}
              rows={3}
              placeholder="Ex: tecnologia, e-commerce, empreendedorismo..."
              className="w-full border border-zinc-200 rounded-md px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </Field>
        </>
      ) : (
        <>
          <Field label="Palavras-chave" hint="Uma palavra-chave por linha">
            <textarea
              value={data.keywords}
              onChange={e => onChange({ keywords: e.target.value })}
              rows={6}
              placeholder={'tênis masculino\ncalçado esportivo\nadidar masculino'}
              className="w-full border border-zinc-200 rounded-md px-3 py-2 text-sm font-mono resize-none focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </Field>

          <Field label="Tipo de correspondência">
            <div className="grid grid-cols-3 gap-2">
              {(['BROAD', 'PHRASE', 'EXACT'] as const).map(m => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChange({ keywordMatchType: m })}
                  className={`rounded-lg border p-2.5 text-xs font-medium transition-colors ${
                    data.keywordMatchType === m
                      ? 'border-brand-500 bg-brand-50 text-brand-700'
                      : 'border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  {m === 'BROAD' ? 'Ampla' : m === 'PHRASE' ? 'Frase' : 'Exata'}
                </button>
              ))}
            </div>
          </Field>
        </>
      )}
    </div>
  )
}

// ─── Step 4: Creatives ────────────────────────────────────────────────────────

function Step4({
  data, onChange, workspaceId,
}: {
  data: WizardConfig
  onChange: (p: Partial<WizardConfig>) => void
  workspaceId: string
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  const isGoogle = data.platform === 'google'
  const MIN_HEADLINES = isGoogle ? 3 : 1
  const MIN_DESCRIPTIONS = isGoogle ? 2 : 1

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return
    setUploading(true)
    setUploadError('')
    try {
      const uploaded: UploadedCreative[] = []
      for (const file of Array.from(files)) {
        const fd = new FormData()
        fd.append('file', file)
        fd.append('workspaceId', workspaceId)
        const res = await fetch('/api/campaigns/upload', { method: 'POST', body: fd })
        const result = await res.json() as { storagePath?: string; fileName?: string; fileType?: string; mimeType?: string; fileSizeBytes?: number; error?: string }
        if (!res.ok || result.error) throw new Error(result.error ?? 'Upload failed')
        uploaded.push({
          storagePath: result.storagePath!,
          fileName: result.fileName!,
          fileType: result.fileType as 'image' | 'video',
          mimeType: result.mimeType!,
          fileSizeBytes: result.fileSizeBytes!,
          previewUrl: URL.createObjectURL(file),
        })
      }
      onChange({ creatives: [...data.creatives, ...uploaded] })
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : 'Erro no upload')
    } finally {
      setUploading(false)
    }
  }

  function removeCreative(idx: number) {
    onChange({ creatives: data.creatives.filter((_, i) => i !== idx) })
  }

  function updateHeadline(idx: number, val: string) {
    const next = [...data.adHeadlines]
    next[idx] = val
    onChange({ adHeadlines: next })
  }

  function updateDescription(idx: number, val: string) {
    const next = [...data.adDescriptions]
    next[idx] = val
    onChange({ adDescriptions: next })
  }

  // Ensure enough headline/description slots
  const headlines = data.adHeadlines.length < MIN_HEADLINES
    ? [...data.adHeadlines, ...Array(MIN_HEADLINES - data.adHeadlines.length).fill('')]
    : data.adHeadlines
  const descriptions = data.adDescriptions.length < MIN_DESCRIPTIONS
    ? [...data.adDescriptions, ...Array(MIN_DESCRIPTIONS - data.adDescriptions.length).fill('')]
    : data.adDescriptions

  return (
    <div className="space-y-5">
      {/* Upload zone */}
      <div>
        <Label className="text-sm font-medium mb-1.5 block">Criativos</Label>
        <div
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); handleFiles(e.dataTransfer.files) }}
          onClick={() => fileRef.current?.click()}
          className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-zinc-200 p-8 cursor-pointer hover:border-brand-300 hover:bg-brand-50/30 transition-colors"
        >
          {uploading ? (
            <Loader2 className="h-6 w-6 text-brand-500 animate-spin" />
          ) : (
            <Upload className="h-6 w-6 text-zinc-300" />
          )}
          <p className="text-sm text-zinc-500">{uploading ? 'Enviando...' : 'Clique ou arraste imagens/vídeos aqui'}</p>
          <p className="text-xs text-zinc-400">PNG, JPG, MP4 · Máx 50 MB</p>
          <input ref={fileRef} type="file" multiple accept="image/*,video/*" className="hidden"
            onChange={e => handleFiles(e.target.files)} />
        </div>
        {uploadError && <p className="text-xs text-danger-600 mt-1.5">{uploadError}</p>}
      </div>

      {/* Preview list */}
      {data.creatives.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {data.creatives.map((c, i) => (
            <div key={c.storagePath} className="relative group w-20 h-20 rounded-lg border border-zinc-200 overflow-hidden bg-zinc-50">
              {c.fileType === 'image' && c.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.previewUrl} alt={c.fileName} className="w-full h-full object-cover" />
              ) : (
                <div className="flex items-center justify-center h-full text-xs text-zinc-400 px-1 text-center">{c.fileName}</div>
              )}
              <button
                type="button"
                onClick={() => removeCreative(i)}
                className="absolute top-0.5 right-0.5 hidden group-hover:flex h-5 w-5 items-center justify-center rounded-full bg-danger-500 text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Ad copy */}
      <Field label="URL de destino">
        <Input
          type="url"
          value={data.destinationUrl}
          onChange={e => onChange({ destinationUrl: e.target.value })}
          placeholder="https://seusite.com/pagina"
        />
      </Field>

      {!isGoogle && (
        <Field label="Texto principal (primary text)" hint="Aparece acima do criativo">
          <textarea
            value={data.adBody}
            onChange={e => onChange({ adBody: e.target.value })}
            rows={3}
            maxLength={600}
            className="w-full border border-zinc-200 rounded-md px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-brand-500"
            placeholder="Apresente seu produto ou serviço..."
          />
        </Field>
      )}

      {/* Headlines */}
      <div className="space-y-2">
        <Label className="text-sm font-medium">
          Títulos ({isGoogle ? '3–15, máx 30 caracteres cada' : 'máx 40 caracteres'})
        </Label>
        {headlines.slice(0, isGoogle ? 6 : 1).map((h, i) => (
          <Input
            key={i}
            value={h}
            onChange={e => updateHeadline(i, e.target.value)}
            maxLength={isGoogle ? 30 : 40}
            placeholder={`Título ${i + 1}${i >= MIN_HEADLINES ? ' (opcional)' : ''}`}
          />
        ))}
        {isGoogle && headlines.length < 15 && (
          <button
            type="button"
            onClick={() => onChange({ adHeadlines: [...data.adHeadlines, ''] })}
            className="text-xs text-brand-600 hover:underline"
          >
            + Adicionar título
          </button>
        )}
      </div>

      {/* Descriptions */}
      <div className="space-y-2">
        <Label className="text-sm font-medium">
          Descrições ({isGoogle ? '2–4, máx 90 caracteres cada' : 'máx 30 caracteres'})
        </Label>
        {descriptions.slice(0, isGoogle ? 4 : 1).map((d, i) => (
          <Input
            key={i}
            value={d}
            onChange={e => updateDescription(i, e.target.value)}
            maxLength={isGoogle ? 90 : 30}
            placeholder={`Descrição ${i + 1}${i >= MIN_DESCRIPTIONS ? ' (opcional)' : ''}`}
          />
        ))}
        {isGoogle && descriptions.length < 4 && (
          <button
            type="button"
            onClick={() => onChange({ adDescriptions: [...data.adDescriptions, ''] })}
            className="text-xs text-brand-600 hover:underline"
          >
            + Adicionar descrição
          </button>
        )}
      </div>
    </div>
  )
}

// ─── Step 5: Review ───────────────────────────────────────────────────────────

function Step5({
  data, clients, adAccounts,
}: {
  data: WizardConfig
  clients: { id: string; name: string }[]
  adAccounts: { id: string; platform: string; account_name: string | null; external_account_id: string; client_id: string }[]
}) {
  const client = clients.find(c => c.id === data.clientId)
  const account = adAccounts.find(a => a.id === data.adAccountId)

  const rows: [string, string][] = [
    ['Cliente', client?.name ?? '—'],
    ['Conta', account?.account_name ?? account?.external_account_id ?? '—'],
    ['Plataforma', data.platform === 'meta' ? 'Meta Ads' : 'Google Ads'],
    ['Nome da campanha', data.campaignName],
    ['Objetivo', data.platform === 'meta'
      ? (META_OBJECTIVES.find(o => o.value === data.metaObjective)?.label ?? data.metaObjective)
      : (GOOGLE_CHANNELS.find(c => c.value === data.googleChannelType)?.label ?? data.googleChannelType)
    ],
    ['Orçamento', `R$ ${data.budgetAmount} / ${data.budgetType === 'daily' ? 'dia' : 'total'}`],
    ['Período', [data.startDate, data.endDate].filter(Boolean).join(' → ') || 'Não definido'],
    ['Países', data.countries.join(', ')],
    ['URL de destino', data.destinationUrl],
    ['Criativos', data.creatives.length > 0 ? `${data.creatives.length} arquivo(s)` : 'Nenhum'],
    ['Títulos', data.adHeadlines.filter(Boolean).join(' | ')],
    ['Descrições', data.adDescriptions.filter(Boolean).join(' | ')],
  ]

  if (data.platform === 'google') {
    const kws = data.keywords.split('\n').filter(Boolean).length
    rows.push(['Palavras-chave', `${kws} palavra(s) — ${data.keywordMatchType}`])
  } else {
    rows.push(['ID da Página', data.metaPageId || '—'])
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-zinc-200 overflow-hidden">
        <div className="bg-zinc-50 px-4 py-2.5 border-b border-zinc-200">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Resumo da campanha</p>
        </div>
        <div className="divide-y divide-zinc-100">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-baseline gap-4 px-4 py-2.5">
              <p className="w-36 shrink-0 text-xs text-zinc-400">{label}</p>
              <p className="text-sm text-zinc-800 min-w-0 break-words">{value || '—'}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800">
        A campanha será criada com status <strong>PAUSADO</strong>. Você pode ativá-la diretamente na plataforma após revisar todas as configurações.
      </div>
    </div>
  )
}

// ─── Wizard ───────────────────────────────────────────────────────────────────

interface WizardProps {
  workspaceId: string
  clients: { id: string; name: string }[]
  adAccounts: { id: string; platform: string; account_name: string | null; external_account_id: string; client_id: string }[]
}

export function CampaignWizard({ workspaceId, clients, adAccounts }: WizardProps) {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [config, setConfig] = useState<WizardConfig>({ ...DEFAULT_STATE })
  const [submissionId, setSubmissionId] = useState<string | null>(null)
  const [publishError, setPublishError] = useState('')
  const [validationError, setValidationError] = useState('')
  const [isPending, startTransition] = useTransition()

  function patch(p: Partial<WizardConfig>) {
    setConfig(prev => ({ ...prev, ...p }))
    setValidationError('')
  }

  function validate(): string {
    if (step === 1) {
      if (!config.clientId) return 'Selecione um cliente'
      if (!config.adAccountId) return 'Selecione uma conta de anúncios'
    }
    if (step === 2) {
      if (!config.campaignName.trim()) return 'Informe o nome da campanha'
      if (!config.budgetAmount || parseFloat(config.budgetAmount) <= 0) return 'Informe um orçamento válido'
      if (!config.startDate) return 'Informe a data de início'
      if (config.platform === 'meta' && !config.metaPageId.trim()) return 'Informe o ID da Página do Facebook'
    }
    if (step === 4) {
      if (!config.destinationUrl) return 'Informe a URL de destino'
      const minH = config.platform === 'google' ? 3 : 1
      const minD = config.platform === 'google' ? 2 : 1
      const filledH = config.adHeadlines.filter(Boolean).length
      const filledD = config.adDescriptions.filter(Boolean).length
      if (filledH < minH) return `Preencha pelo menos ${minH} título(s)`
      if (filledD < minD) return `Preencha pelo menos ${minD} descrição(ões)`
    }
    return ''
  }

  function next() {
    const err = validate()
    if (err) { setValidationError(err); return }
    setStep(s => Math.min(s + 1, 5))
    setValidationError('')
  }

  function back() {
    setStep(s => Math.max(s - 1, 1))
    setValidationError('')
  }

  function handlePublish() {
    startTransition(async () => {
      setPublishError('')
      let sid = submissionId
      if (!sid) {
        const { submissionId: newId, error } = await saveCampaignDraftAction(config, workspaceId)
        if (error || !newId) { setPublishError(error ?? 'Erro ao salvar'); return }
        sid = newId
        setSubmissionId(sid)
      }
      const { error, externalCampaignId } = await publishCampaignAction(sid, workspaceId)
      if (error) {
        setPublishError(error)
      } else {
        router.push(`/workspace/${workspaceId}/campaigns?published=${externalCampaignId}`)
      }
    })
  }

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => router.push(`/workspace/${workspaceId}/campaigns`)}
          className="text-zinc-400 hover:text-zinc-600 transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-semibold text-zinc-900">Nova campanha</h1>
          <p className="text-sm text-zinc-500 mt-0.5">Crie e publique uma campanha via API</p>
        </div>
      </div>

      {/* Step indicator */}
      <StepIndicator current={step} total={5} />

      {/* Step content */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6">
        {step === 1 && <Step1 data={config} onChange={patch} clients={clients} adAccounts={adAccounts} />}
        {step === 2 && <Step2 data={config} onChange={patch} />}
        {step === 3 && <Step3 data={config} onChange={patch} />}
        {step === 4 && <Step4 data={config} onChange={patch} workspaceId={workspaceId} />}
        {step === 5 && <Step5 data={config} clients={clients} adAccounts={adAccounts} />}
      </div>

      {/* Validation + publish errors */}
      {validationError && (
        <p className="text-sm text-danger-600 bg-danger-50 border border-danger-200 rounded-md px-3 py-2">
          {validationError}
        </p>
      )}
      {publishError && (
        <p className="text-sm text-danger-600 bg-danger-50 border border-danger-200 rounded-md px-3 py-2 whitespace-pre-wrap">
          Erro ao publicar: {publishError}
        </p>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <Button variant="secondary" onClick={back} disabled={step === 1 || isPending}>
          <ArrowLeft className="h-4 w-4 mr-1.5" /> Voltar
        </Button>

        {step < 5 ? (
          <Button onClick={next} disabled={isPending}>
            Próximo <ArrowRight className="h-4 w-4 ml-1.5" />
          </Button>
        ) : (
          <Button onClick={handlePublish} disabled={isPending}>
            {isPending
              ? <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> Publicando...</>
              : <><Check className="h-4 w-4 mr-1.5" /> Publicar campanha</>
            }
          </Button>
        )}
      </div>
    </div>
  )
}

// ─── Platform icons ───────────────────────────────────────────────────────────

function MetaIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden fill="none">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069z" fill="#E1306C" />
      <path d="M12 6.865a5.135 5.135 0 110 10.27 5.135 5.135 0 010-10.27zm0 1.802a3.333 3.333 0 100 6.666 3.333 3.333 0 000-6.666zm5.338-3.205a1.2 1.2 0 110 2.4 1.2 1.2 0 010-2.4z" fill="white" />
    </svg>
  )
}

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  )
}
