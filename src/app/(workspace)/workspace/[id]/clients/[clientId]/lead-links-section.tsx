'use client'

import { useActionState, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import * as Dialog from '@radix-ui/react-dialog'
import { Check, Copy, ExternalLink, Loader2, Plus, Trash2, X } from 'lucide-react'
import { createLeadLinkAction, deleteLeadLinkAction } from '@/lib/actions/lead-links'
import { formatDate } from '@/lib/utils'

interface AdAccount {
  id: string
  account_name: string | null
  platform: string
  external_account_id: string
}

interface LeadLink {
  id: string
  label: string | null
  whatsapp_phone: string
  whatsapp_message: string | null
  utm_source: string | null
  utm_medium: string | null
  utm_campaign: string | null
  utm_content: string | null
  short_code: string
  created_at: string
}

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" size="sm" disabled={pending}>
      {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      Criar link
    </Button>
  )
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  async function handleCopy() {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <button
      onClick={handleCopy}
      className="p-1.5 rounded text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
      title="Copiar link"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-success-500" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  )
}

function buildTrackingUrl(shortCode: string): string {
  const base = typeof window !== 'undefined' ? window.location.origin : ''
  return `${base}/t/${shortCode}`
}

function CreateLinkDialog({
  clientId,
  workspaceId,
  adAccounts,
}: {
  clientId: string
  workspaceId: string
  adAccounts: AdAccount[]
}) {
  const [open, setOpen] = useState(false)
  const [state, action] = useActionState(createLeadLinkAction, null)

  // Close on success
  if (state?.success && open) setOpen(false)

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button size="sm">
          <Plus className="h-3.5 w-3.5" />
          Novo link
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-40 animate-in fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-4">
            <Dialog.Title className="text-sm font-semibold text-zinc-900">
              Novo link de rastreamento
            </Dialog.Title>
            <Dialog.Close asChild>
              <button className="text-zinc-400 hover:text-zinc-700"><X className="h-4 w-4" /></button>
            </Dialog.Close>
          </div>

          <form action={action} className="space-y-3">
            <input type="hidden" name="clientId" value={clientId} />
            <input type="hidden" name="workspaceId" value={workspaceId} />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-zinc-600 block mb-1">Nome do link</label>
                <input
                  name="label"
                  placeholder="ex: Campanha Verão"
                  className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-zinc-600 block mb-1">Número WhatsApp *</label>
                <input
                  name="whatsappPhone"
                  required
                  placeholder="5511999998888"
                  className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-600 block mb-1">
                Mensagem pré-preenchida (opcional)
              </label>
              <input
                name="whatsappMessage"
                placeholder="Olá, vi seu anúncio e gostaria de mais informações."
                className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-zinc-600 block mb-1">UTM Source</label>
                <input
                  name="utmSource"
                  defaultValue="meta"
                  className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-zinc-600 block mb-1">UTM Medium</label>
                <input
                  name="utmMedium"
                  defaultValue="cpc"
                  className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-zinc-600 block mb-1">UTM Campaign</label>
                <input
                  name="utmCampaign"
                  placeholder="nome-da-campanha"
                  className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-zinc-600 block mb-1">UTM Content</label>
                <input
                  name="utmContent"
                  placeholder="variacao-criativo"
                  className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            </div>

            {adAccounts.length > 0 && (
              <div>
                <label className="text-xs font-medium text-zinc-600 block mb-1">
                  Conta de anúncios (opcional)
                </label>
                <select
                  name="adAccountId"
                  className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                >
                  <option value="">Nenhuma</option>
                  {adAccounts.map(a => (
                    <option key={a.id} value={a.id}>
                      {a.account_name ?? a.external_account_id} ({a.platform})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {state?.error && <p className="text-xs text-danger-600">{state.error}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <Dialog.Close asChild>
                <Button variant="ghost" size="sm">Cancelar</Button>
              </Dialog.Close>
              <SubmitButton />
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function LeadLinksSection({
  clientId,
  workspaceId,
  links,
  adAccounts,
}: {
  clientId: string
  workspaceId: string
  links: LeadLink[]
  adAccounts: AdAccount[]
}) {
  async function handleDelete(linkId: string) {
    await deleteLeadLinkAction(linkId, workspaceId, clientId)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-zinc-900">Links de Rastreamento</h3>
        <CreateLinkDialog clientId={clientId} workspaceId={workspaceId} adAccounts={adAccounts} />
      </div>

      {links.length === 0 ? (
        <p className="text-xs text-zinc-400 py-2">
          Nenhum link criado. Crie links de rastreamento para capturar leads e alimentar o pixel Meta automaticamente.
        </p>
      ) : (
        <div className="space-y-2">
          {links.map(link => {
            const trackingUrl = buildTrackingUrl(link.short_code)
            return (
              <div key={link.id} className="rounded-lg border border-zinc-200 bg-zinc-50/50 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-zinc-900 truncate">
                        {link.label ?? `Link /${link.short_code}`}
                      </span>
                      {link.utm_source && (
                        <Badge variant="default">{link.utm_source}/{link.utm_medium}</Badge>
                      )}
                      {link.utm_campaign && (
                        <Badge variant="info">{link.utm_campaign}</Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <code className="text-xs text-brand-700 bg-brand-50 px-2 py-0.5 rounded border border-brand-100 truncate max-w-64">
                        {trackingUrl}
                      </code>
                      <CopyButton text={trackingUrl} />
                      <a
                        href={trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
                        title="Abrir link"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>

                    <p className="text-xs text-zinc-400">
                      wa.me/{link.whatsapp_phone} · criado em {formatDate(link.created_at)}
                    </p>
                  </div>

                  <button
                    onClick={() => handleDelete(link.id)}
                    className="p-1.5 rounded text-zinc-400 hover:text-danger-600 hover:bg-danger-50 transition-colors shrink-0"
                    title="Remover link"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
