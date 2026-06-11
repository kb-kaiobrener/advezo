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
import { updateClientAction } from '@/lib/actions/clients'

type Client = {
  id: string
  name: string
  email: string
  platforms: string[]
  status: string
  auth_user_id: string | null
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  client: Client
}

const initialState = { error: null as string | null, fieldErrors: undefined as Record<string, string[]> | undefined, success: false }

function SubmitButton() {
  const { pending } = useFormStatus()
  return <Button type="submit" loading={pending}>Salvar alterações</Button>
}

const PLATFORMS = [
  { value: 'meta', label: 'Meta Ads' },
  { value: 'google', label: 'Google Ads' },
]

export function EditClientDialog({ open, onOpenChange, client }: Props) {
  const [state, action] = useActionState(updateClientAction, initialState)

  useEffect(() => {
    if (state.success) onOpenChange(false)
  }, [state.success, onOpenChange])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar Cliente</DialogTitle>
          <DialogDescription>{client.name}</DialogDescription>
        </DialogHeader>

        <form action={action}>
          <DialogBody className="space-y-4">
            {state.error && (
              <p className="rounded-md bg-danger-50 px-3 py-2 text-sm text-danger-700">{state.error}</p>
            )}

            <input type="hidden" name="id" value={client.id} />

            <div className="space-y-1.5">
              <Label htmlFor="e-name">Nome do cliente</Label>
              <Input
                id="e-name"
                name="name"
                defaultValue={client.name}
                error={!!state.fieldErrors?.name}
              />
              {state.fieldErrors?.name?.[0] && (
                <p className="text-xs text-danger-600">{state.fieldErrors.name[0]}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="e-email">E-mail de contato</Label>
              <Input
                id="e-email"
                name="email"
                type="email"
                defaultValue={client.email}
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
                      defaultChecked={client.platforms.includes(p.value)}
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
