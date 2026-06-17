'use client'

import { useActionState, useEffect, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import * as Dialog from '@radix-ui/react-dialog'
import { AlertTriangle, CheckCircle2, MessageSquare, Phone, Plus, Trash2, X } from 'lucide-react'
import {
  saveWhatsappReportConfigAction,
  deleteWhatsappReportConfigAction,
  toggleWhatsappReportConfigAction,
} from '@/lib/actions/whatsapp-reports'

interface Connection {
  id: string
  label: string | null
  phone_number: string | null
  display_name: string | null
  status: string
}

interface ReportConfig {
  id: string
  connection_id: string | null
  recipient_phone: string
  frequency: string
  send_hour: number
  send_day_of_week: number | null
  send_day_of_month: number | null
  enabled: boolean
  last_sent_at: string | null
}

const FREQ_LABELS: Record<string, string> = { daily: 'Diário', weekly: 'Semanal', monthly: 'Mensal' }
const DAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function fmtHour(h: number) {
  return `${String(h).padStart(2, '0')}:00`
}

function scheduleSummary(cfg: ReportConfig): string {
  const hour = fmtHour(cfg.send_hour)
  if (cfg.frequency === 'daily') return `Diário às ${hour}`
  if (cfg.frequency === 'weekly') {
    const day = DAY_LABELS[cfg.send_day_of_week ?? 1]
    return `Toda ${day} às ${hour}`
  }
  return `Dia ${cfg.send_day_of_month ?? 1} de cada mês às ${hour}`
}

function ConfigForm({
  connections,
  clientId,
  workspaceId,
  initialConfig,
  onClose,
}: {
  connections: Connection[]
  clientId: string
  workspaceId: string
  initialConfig?: ReportConfig
  onClose: () => void
}) {
  const [frequency, setFrequency] = useState(initialConfig?.frequency ?? 'weekly')
  const [state, formAction] = useActionState(saveWhatsappReportConfigAction, null)

  useEffect(() => {
    if (state?.success) onClose()
  }, [state?.success, onClose])

  const connectedConnections = connections.filter(c => c.status === 'connected')

  return (
    <form action={formAction} className="space-y-4">
      {initialConfig && <input type="hidden" name="configId" value={initialConfig.id} />}
      <input type="hidden" name="clientId" value={clientId} />
      <input type="hidden" name="workspaceId" value={workspaceId} />

      {/* Connection */}
      <div>
        <label className="text-xs font-medium text-zinc-600 block mb-1">
          Conexão WhatsApp <span className="text-danger-500">*</span>
        </label>
        {connectedConnections.length === 0 ? (
          <p className="text-xs text-warning-600 bg-warning-50 rounded px-3 py-2">
            Nenhuma conexão WhatsApp ativa. Configure em Configurações → WhatsApp.
          </p>
        ) : (
          <select
            name="connectionId"
            defaultValue={initialConfig?.connection_id ?? undefined}
            required
            className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="">Selecione uma conexão</option>
            {connectedConnections.map(c => (
              <option key={c.id} value={c.id}>
                {c.label ?? 'Conexão WhatsApp'}
                {c.phone_number && ` (+${c.phone_number})`}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Recipient */}
      <div>
        <label className="text-xs font-medium text-zinc-600 block mb-1">
          Número destinatário (DDI + DDD + número) <span className="text-danger-500">*</span>
        </label>
        <input
          type="tel"
          name="recipientPhone"
          defaultValue={initialConfig?.recipient_phone ?? ''}
          placeholder="5511999998888"
          required
          className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        />
        <p className="text-xs text-zinc-400 mt-0.5">Somente dígitos, incluindo código do país (55 para Brasil)</p>
      </div>

      {/* Frequency */}
      <div>
        <label className="text-xs font-medium text-zinc-600 block mb-1.5">Frequência</label>
        <div className="flex rounded-md border border-zinc-200 overflow-hidden text-xs">
          {(['daily', 'weekly', 'monthly'] as const).map(f => (
            <button
              key={f}
              type="button"
              onClick={() => setFrequency(f)}
              className={`flex-1 py-2 font-medium transition-colors ${frequency === f ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:bg-zinc-50'}`}
            >
              {FREQ_LABELS[f]}
            </button>
          ))}
        </div>
        <input type="hidden" name="frequency" value={frequency} />
      </div>

      {/* Day (weekly) */}
      {frequency === 'weekly' && (
        <div>
          <label className="text-xs font-medium text-zinc-600 block mb-1.5">Dia da semana</label>
          <select
            name="sendDayOfWeek"
            defaultValue={initialConfig?.send_day_of_week ?? 1}
            className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            {DAY_LABELS.map((d, i) => (
              <option key={i} value={i}>{d}</option>
            ))}
          </select>
        </div>
      )}

      {/* Day (monthly) */}
      {frequency === 'monthly' && (
        <div>
          <label className="text-xs font-medium text-zinc-600 block mb-1.5">Dia do mês</label>
          <select
            name="sendDayOfMonth"
            defaultValue={initialConfig?.send_day_of_month ?? 1}
            className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            {Array.from({ length: 28 }, (_, i) => i + 1).map(d => (
              <option key={d} value={d}>Dia {d}</option>
            ))}
          </select>
        </div>
      )}

      {/* Hour */}
      <div>
        <label className="text-xs font-medium text-zinc-600 block mb-1.5">
          Horário de envio
        </label>
        <select
          name="sendHour"
          defaultValue={initialConfig?.send_hour ?? 8}
          className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        >
          {Array.from({ length: 24 }, (_, i) => i).map(h => (
            <option key={h} value={h}>{fmtHour(h)}</option>
          ))}
        </select>
      </div>

      {state?.error && <p className="text-xs text-danger-600">{state.error}</p>}

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancelar</Button>
        <Button type="submit" size="sm" disabled={connectedConnections.length === 0}>
          Salvar
        </Button>
      </div>
    </form>
  )
}

export function WhatsappReportSection({
  clientId,
  workspaceId,
  connections,
  reportConfigs,
}: {
  clientId: string
  workspaceId: string
  connections: Connection[]
  reportConfigs: ReportConfig[]
}) {
  const [modalOpen, setModalOpen] = useState(false)
  const [editingConfig, setEditingConfig] = useState<ReportConfig | undefined>()
  const [, startTransition] = useTransition()

  function openCreate() {
    setEditingConfig(undefined)
    setModalOpen(true)
  }

  function openEdit(cfg: ReportConfig) {
    setEditingConfig(cfg)
    setModalOpen(true)
  }

  function handleDelete(cfg: ReportConfig) {
    startTransition(async () => {
      await deleteWhatsappReportConfigAction(cfg.id, workspaceId, clientId)
    })
  }

  function handleToggle(cfg: ReportConfig) {
    startTransition(async () => {
      await toggleWhatsappReportConfigAction(cfg.id, !cfg.enabled, workspaceId, clientId)
    })
  }

  const connMap = Object.fromEntries(connections.map(c => [c.id, c]))

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-zinc-800 flex items-center gap-1.5">
            <MessageSquare className="h-4 w-4 text-zinc-400" />
            Relatórios WhatsApp
          </h3>
          {reportConfigs.length > 0 && (
            <p className="text-xs text-zinc-400 mt-0.5">
              {reportConfigs.filter(c => c.enabled).length} ativo{reportConfigs.filter(c => c.enabled).length !== 1 ? 's' : ''}
            </p>
          )}
        </div>
        <Button size="sm" variant="secondary" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" />
          Adicionar
        </Button>
      </div>

      {reportConfigs.length === 0 ? (
        <p className="text-xs text-zinc-400">
          Nenhum relatório configurado. Adicione para receber atualizações automáticas.
        </p>
      ) : (
        <ul className="space-y-2">
          {reportConfigs.map(cfg => {
            const conn = cfg.connection_id ? connMap[cfg.connection_id] : undefined
            const orphaned = cfg.connection_id === null
            return (
              <li
                key={cfg.id}
                className={`flex items-center justify-between rounded-lg border px-3 py-2.5 ${orphaned ? 'border-warning-200 bg-warning-50' : cfg.enabled ? 'border-zinc-200 bg-white' : 'border-zinc-100 bg-zinc-50'}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-xs font-medium text-zinc-800 truncate">
                      <Phone className="h-3 w-3 inline mr-0.5 text-zinc-400" />
                      +{cfg.recipient_phone}
                    </span>
                    {!cfg.enabled && !orphaned && <Badge variant="default" className="text-[10px]">Pausado</Badge>}
                    {orphaned && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-warning-700 bg-warning-100 rounded px-1.5 py-0.5">
                        <AlertTriangle className="h-2.5 w-2.5" />
                        Conexão removida
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400">
                    {scheduleSummary(cfg)}
                    {orphaned && (
                      <span className="ml-2 text-warning-600">· Edite para vincular uma conexão ativa</span>
                    )}
                    {conn && (
                      <span className="ml-2 text-zinc-300">
                        · {conn.label ?? 'WhatsApp'}
                        {conn.status !== 'connected' && (
                          <span className="text-warning-500 ml-1">(desconectado)</span>
                        )}
                      </span>
                    )}
                  </p>
                  {cfg.last_sent_at && (
                    <p className="text-[10px] text-zinc-300 mt-0.5">
                      Último envio: {new Date(cfg.last_sent_at).toLocaleString('pt-BR')}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 ml-3 shrink-0">
                  <button
                    onClick={() => handleToggle(cfg)}
                    title={cfg.enabled ? 'Pausar' : 'Ativar'}
                    className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${cfg.enabled ? 'bg-brand-600' : 'bg-zinc-200'}`}
                  >
                    <span className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${cfg.enabled ? 'translate-x-3.5' : 'translate-x-0.5'}`} />
                  </button>
                  <button
                    onClick={() => openEdit(cfg)}
                    className="p-1 text-zinc-400 hover:text-zinc-700 rounded hover:bg-zinc-100 transition-colors"
                    title="Editar"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(cfg)}
                    className="p-1 text-zinc-400 hover:text-danger-600 rounded hover:bg-danger-50 transition-colors"
                    title="Excluir"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Dialog.Root open={modalOpen} onOpenChange={setModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/40 z-40 animate-in fade-in-0" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between mb-5">
              <Dialog.Title className="text-sm font-semibold text-zinc-900">
                {editingConfig ? 'Editar relatório' : 'Novo relatório WhatsApp'}
              </Dialog.Title>
              <Dialog.Close asChild>
                <button className="text-zinc-400 hover:text-zinc-700">
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>
            <ConfigForm
              connections={connections}
              clientId={clientId}
              workspaceId={workspaceId}
              initialConfig={editingConfig}
              onClose={() => setModalOpen(false)}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
