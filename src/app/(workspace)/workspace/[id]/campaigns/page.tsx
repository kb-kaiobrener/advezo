import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Calendar, ExternalLink, Megaphone, Plus, RefreshCw, XCircle } from 'lucide-react'

interface PageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<{ published?: string }>
}

const STATUS_CONFIG: Record<string, { label: string; variant: 'default' | 'warning' | 'active' | 'danger' | 'info' }> = {
  draft:     { label: 'Rascunho',  variant: 'default' },
  pending:   { label: 'Publicando', variant: 'warning' },
  published: { label: 'Publicado', variant: 'active' },
  error:     { label: 'Erro',      variant: 'danger' },
}

const PLATFORM_LABELS: Record<string, string> = { meta: 'Meta Ads', google: 'Google Ads' }

export default async function CampaignsPage({ params, searchParams }: PageProps) {
  const { id: workspaceId } = await params
  const { published } = await searchParams

  const supabase = await createClient()

  const [{ data: workspace }, { data: submissions }, { data: clients }] = await Promise.all([
    supabase.from('workspaces').select('id, name').eq('id', workspaceId).single(),
    supabase
      .from('campaign_submissions')
      .select('id, platform, config, status, external_campaign_id, publish_error, published_at, created_at, client_id, ad_account_id')
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false }),
    supabase
      .from('clients')
      .select('id, name')
      .eq('workspace_id', workspaceId),
  ])

  if (!workspace) notFound()

  const clientMap = Object.fromEntries((clients ?? []).map(c => [c.id, c.name]))

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900">Campanhas</h1>
          <p className="text-sm text-zinc-500 mt-0.5">Crie e publique campanhas via Meta Ads e Google Ads</p>
        </div>
        <Button asChild>
          <Link href={`/workspace/${workspaceId}/campaigns/new`}>
            <Plus className="h-4 w-4 mr-1.5" />
            Nova campanha
          </Link>
        </Button>
      </div>

      {/* Published toast */}
      {published && (
        <div className="flex items-center gap-2 rounded-lg border border-success-200 bg-success-50 px-4 py-3 text-sm text-success-800">
          <span className="h-2 w-2 rounded-full bg-success-500 shrink-0" />
          Campanha publicada com sucesso! ID externo: <strong>{published}</strong>
        </div>
      )}

      {!submissions?.length ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-12 text-center">
          <Megaphone className="h-8 w-8 text-zinc-200 mx-auto mb-3" />
          <p className="text-sm font-medium text-zinc-500">Nenhuma campanha criada ainda</p>
          <p className="text-xs text-zinc-400 mt-1">Use o assistente para criar e publicar campanhas via API</p>
          <Button asChild className="mt-4">
            <Link href={`/workspace/${workspaceId}/campaigns/new`}>
              <Plus className="h-4 w-4 mr-1.5" /> Criar campanha
            </Link>
          </Button>
        </div>
      ) : (
        <div className="border border-zinc-200 rounded-xl overflow-hidden divide-y divide-zinc-100 bg-white">
          {submissions.map(s => {
            const cfg = s.config as Record<string, unknown>
            const campaignName = cfg.campaignName as string ?? '—'
            const st = STATUS_CONFIG[s.status] ?? { label: s.status, variant: 'default' as const }
            const platformUrl = s.platform === 'meta' && s.external_campaign_id
              ? `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${(s.ad_account_id ?? '').replace('act_', '')}&selected_campaign_ids=${s.external_campaign_id}`
              : s.platform === 'google' && s.external_campaign_id
              ? `https://ads.google.com/aw/campaigns?campaignId=${s.external_campaign_id}`
              : null

            return (
              <div key={s.id} className="px-5 py-4 flex items-start gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-zinc-900">{campaignName}</p>
                    <Badge variant={st.variant}>{st.label}</Badge>
                    <Badge variant="default">{PLATFORM_LABELS[s.platform] ?? s.platform}</Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-zinc-400">
                    <span>{clientMap[s.client_id] ?? '—'}</span>
                    {cfg.budgetAmount != null && (
                      <span>R$ {String(cfg.budgetAmount)} / {cfg.budgetType === 'daily' ? 'dia' : 'total'}</span>
                    )}
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {new Date(s.created_at).toLocaleDateString('pt-BR')}
                    </span>
                    {s.external_campaign_id && (
                      <span className="font-mono text-zinc-300">{String(s.external_campaign_id)}</span>
                    )}
                  </div>

                  {s.status === 'error' && s.publish_error && (
                    <div className="mt-2 flex items-start gap-1.5 text-xs text-danger-600 bg-danger-50 rounded-md px-2.5 py-1.5">
                      <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{s.publish_error}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {platformUrl && (
                    <a
                      href={platformUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 text-xs text-brand-600 hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Ver na plataforma
                    </a>
                  )}
                  {s.status === 'error' && (
                    <Button variant="secondary" size="sm" asChild>
                      <Link href={`/workspace/${workspaceId}/campaigns/new`}>
                        <RefreshCw className="h-3.5 w-3.5 mr-1" /> Tentar novamente
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
