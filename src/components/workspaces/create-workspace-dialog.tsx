'use client'

import { useActionState, useEffect } from 'react'
import { useFormStatus } from 'react-dom'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogBody,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createWorkspaceAction } from '@/lib/actions/workspaces'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const initialState = { error: null as string | null, fieldErrors: undefined, success: false }

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" loading={pending}>
      Criar workspace
    </Button>
  )
}

export function CreateWorkspaceDialog({ open, onOpenChange }: Props) {
  const [state, action] = useActionState(createWorkspaceAction, initialState)

  useEffect(() => {
    if (state.success) {
      onOpenChange(false)
    }
  }, [state.success, onOpenChange])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo Workspace</DialogTitle>
          <DialogDescription>
            Crie um workspace para uma agência ou gestor. Um convite será enviado ao responsável.
          </DialogDescription>
        </DialogHeader>

        <form action={action}>
          <DialogBody className="space-y-4">
            {state.error && (
              <p className="rounded-md bg-danger-50 px-3 py-2 text-sm text-danger-700">
                {state.error}
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="ws-name">Nome do workspace</Label>
              <Input
                id="ws-name"
                name="name"
                placeholder="Ex: Agência Crescimento"
                autoFocus
                error={state.fieldErrors?.name?.[0]}
              />
              {state.fieldErrors?.name?.[0] && (
                <p className="text-xs text-danger-600">{state.fieldErrors.name[0]}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ws-owner">E-mail do responsável (owner)</Label>
              <Input
                id="ws-owner"
                name="ownerEmail"
                type="email"
                placeholder="owner@agencia.com"
                error={state.fieldErrors?.ownerEmail?.[0]}
              />
              {state.fieldErrors?.ownerEmail?.[0] && (
                <p className="text-xs text-danger-600">{state.fieldErrors.ownerEmail[0]}</p>
              )}
              <p className="text-xs text-zinc-400">
                O responsável receberá um convite por e-mail para acessar o workspace.
              </p>
            </div>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <SubmitButton />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
