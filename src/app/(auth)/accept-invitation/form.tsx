'use client'

import { useActionState, useEffect } from 'react'
import { useFormStatus } from 'react-dom'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { acceptInvitationAction } from '@/lib/actions/clients'

type Props = { token: string }

const initialState = {
  error: null as string | null,
  fieldErrors: undefined as Record<string, string[]> | undefined,
  success: false,
}

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" className="w-full" loading={pending}>
      Criar minha senha
    </Button>
  )
}

export function AcceptInvitationForm({ token }: Props) {
  const router = useRouter()
  const [state, action] = useActionState(acceptInvitationAction, initialState)

  useEffect(() => {
    if (state.success) router.replace('/')
  }, [state.success, router])

  return (
    <>
      {state.error && (
        <div className="mb-4 rounded-md bg-danger-50 px-3 py-2.5">
          <p className="text-sm text-danger-700">{state.error}</p>
        </div>
      )}

      <form action={action} className="space-y-4">
        <input type="hidden" name="token" value={token} />

        <div className="space-y-1.5">
          <Label htmlFor="password">Senha</Label>
          <Input
            id="password"
            name="password"
            type="password"
            placeholder="Mínimo 8 caracteres"
            autoFocus
            error={!!state.fieldErrors?.password}
          />
          {state.fieldErrors?.password?.[0] && (
            <p className="text-xs text-danger-600">{state.fieldErrors.password[0]}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword">Confirmar senha</Label>
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            placeholder="Repita a senha"
            error={!!state.fieldErrors?.confirmPassword}
          />
          {state.fieldErrors?.confirmPassword?.[0] && (
            <p className="text-xs text-danger-600">{state.fieldErrors.confirmPassword[0]}</p>
          )}
        </div>

        <SubmitButton />
      </form>
    </>
  )
}
