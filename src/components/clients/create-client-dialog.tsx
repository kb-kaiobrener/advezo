'use client'

import { useActionState, useEffect } from 'react'
import { useFormStatus } from 'react-dom'
import {
  Dialog, DialogContent, DialogHeader, DialogFooter,
  DialogBody, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createClientAction } from '@/lib/actions/clients'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceId: string
}

const initialState = { error: null as string | null, fieldErrors: undefined as Record<string, string[]> | undefined, success: false }

function SubmitButton() {
  const { pending } = useFormStatus()
  return <Button type="submit" loading={pending}>Cadastrar cliente</Button>
}

const PLATFORMS = [
  { value: 'meta', label: 'Meta Ads' },
  { value: 'google', label: 'Google Ads' },
]

export function CreateClientDialog({ open, onOpenChange, workspaceId }: Props) {
  const [state, action] = useActionState(createClientAction, initialState)

  useEffect(() => {
    if (state.success) onOpenChange(false)
  }, [state.success, onOpenChange])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo Cliente</DialogTitle>
          <DialogDescription>
            Cadastre um cliente anunciante neste workspace.
          </DialogDescription>
        </DialogHeader>

        <form action={action}>
          <input type="hidden" name="workspace_id" value={workspaceId} />
          <DialogBody className="space-y-4">
            {state.error && (
              <p className="rounded-md bg-danger-50 px-3 py-2 text-sm text-danger-700">{state.error}</p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="c-name">Nome do cliente</Label>
              <Input
                id="c-name"
                name="name"
                placeholder="Ex: Marca Crescimento"
                autoFocus
                error={!!state.fieldErrors?.name}
              />
              {state.fieldErrors?.name?.[0] && (
                <p className="text-xs text-danger-600">{state.fieldErrors.name[0]}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="c-email">E-mail de contato</Label>
              <Input
                id="c-email"
                name="email"
                type="email"
                placeholder="cliente@empresa.com"
                error={!!state.fieldErrors?.email}
              />
              {state.fieldErrors?.email?.[0] && (
                <p className="text-xs text-danger-600">{state.fieldErrors.email[0]}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Plataformas</Label>
              <div className="flex gap-3">
                {PLATFORMS.map((p) => (
                  <label key={p.value} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      name="platforms"
                      value={p.value}
                      defaultChecked
                      className="h-4 w-4 rounded border-zinc-300 text-brand-600 focus:ring-brand-500"
                    />
                    <span className="text-sm text-zinc-700">{p.label}</span>
                  </label>
                ))}
              </div>
              {state.fieldErrors?.platforms?.[0] && (
                <p className="text-xs text-danger-600">{state.fieldErrors.platforms[0]}</p>
              )}
            </div>
          </DialogBody>

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <SubmitButton />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
