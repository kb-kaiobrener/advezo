'use client'

import { useActionState, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { Button } from '@/components/ui/button'
import { CheckCircle2, Edit2, Loader2, Trash2, Zap } from 'lucide-react'
import { savePixelConfigAction, deletePixelConfigAction } from '@/lib/actions/lead-links'

interface PixelConfig {
  id: string
  pixel_id: string
  test_event_code: string | null
  enabled: boolean
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" size="sm" disabled={pending}>
      {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {label}
    </Button>
  )
}

function PixelForm({
  clientId,
  workspaceId,
  existing,
  onCancel,
}: {
  clientId: string
  workspaceId: string
  existing?: PixelConfig
  onCancel?: () => void
}) {
  const [state, action] = useActionState(savePixelConfigAction, null)

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="clientId" value={clientId} />
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="isUpdate" value={existing ? 'true' : 'false'} />

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-zinc-600 block mb-1">Pixel ID *</label>
          <input
            name="pixelId"
            required
            defaultValue={existing?.pixel_id}
            placeholder="123456789012345"
            className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-zinc-600 block mb-1">
            Token de Acesso {existing ? '(deixe em branco para manter)' : '*'}
          </label>
          <input
            name="accessToken"
            type="password"
            required={!existing}
            placeholder={existing ? '••••••••••••' : 'EAAxxxxxxx...'}
            className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-medium text-zinc-600 block mb-1">
          Test Event Code (opcional)
        </label>
        <input
          name="testEventCode"
          defaultValue={existing?.test_event_code ?? ''}
          placeholder="TEST12345"
          className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        />
        <p className="text-xs text-zinc-400 mt-1">
          Use para validar eventos no Gerenciador de Eventos antes de ir à produção.
        </p>
      </div>

      {state?.error && (
        <p className="text-xs text-danger-600">{state.error}</p>
      )}

      <div className="flex items-center gap-2">
        <SubmitButton label={existing ? 'Salvar alterações' : 'Conectar pixel'} />
        {onCancel && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  )
}

export function PixelConfigSection({
  clientId,
  workspaceId,
  pixelConfig,
}: {
  clientId: string
  workspaceId: string
  pixelConfig: PixelConfig | null
}) {
  const [editing, setEditing] = useState(false)

  async function handleDelete() {
    if (!pixelConfig) return
    await deletePixelConfigAction(pixelConfig.id, workspaceId, clientId)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-zinc-500" />
          <h3 className="text-sm font-semibold text-zinc-900">Pixel Meta / Conversions API</h3>
        </div>
        {pixelConfig && !editing && (
          <div className="flex items-center gap-1.5">
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
              <Edit2 className="h-3.5 w-3.5" />
              Editar
            </Button>
            <button
              onClick={handleDelete}
              className="p-1.5 rounded text-zinc-400 hover:text-danger-600 hover:bg-danger-50 transition-colors"
              title="Remover pixel"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {pixelConfig && !editing ? (
        <div className="flex items-center gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3">
          <CheckCircle2 className="h-4 w-4 text-success-500 shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-zinc-900">Pixel {pixelConfig.pixel_id}</p>
            {pixelConfig.test_event_code && (
              <p className="text-xs text-warning-600">Modo teste: {pixelConfig.test_event_code}</p>
            )}
          </div>
        </div>
      ) : (
        <PixelForm
          clientId={clientId}
          workspaceId={workspaceId}
          existing={editing ? pixelConfig ?? undefined : undefined}
          onCancel={editing ? () => setEditing(false) : undefined}
        />
      )}
    </div>
  )
}
