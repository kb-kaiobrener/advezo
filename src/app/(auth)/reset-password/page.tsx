'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import Link from 'next/link'
import { ArrowLeft, CheckCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { resetPasswordAction, type AuthActionState } from '@/lib/actions/auth'

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" className="w-full" loading={pending} size="lg">
      {pending ? 'Enviando…' : 'Enviar link de redefinição'}
    </Button>
  )
}

export default function ResetPasswordPage() {
  const [state, action] = useActionState<AuthActionState, FormData>(
    resetPasswordAction,
    { error: null }
  )

  const emailSent = !state.error && state.error !== null

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          {emailSent ? (
            <div className="text-center py-4">
              <CheckCircle className="mx-auto h-10 w-10 text-success-500 mb-3" />
              <h2 className="text-base font-semibold text-zinc-900">Email enviado</h2>
              <p className="mt-2 text-sm text-zinc-500">
                Verifique sua caixa de entrada e clique no link de redefinição.
                O link expira em 1 hora.
              </p>
              <Link href="/login" className="mt-4 inline-block text-sm text-brand-600 hover:underline">
                Voltar para o login
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-5">
                <Link
                  href="/login"
                  className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-700 mb-4"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Voltar
                </Link>
                <h2 className="text-base font-semibold text-zinc-900">Redefinir senha</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Informe seu email e enviaremos um link para redefinir sua senha.
                </p>
              </div>

              {state.error && (
                <div className="mb-4 rounded-md bg-danger-50 border border-danger-200 px-3 py-2.5">
                  <p className="text-sm text-danger-700">{state.error}</p>
                </div>
              )}

              <form action={action} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="seu@email.com"
                    autoFocus
                    error={!!state.fieldErrors?.email}
                  />
                  {state.fieldErrors?.email && (
                    <p className="text-xs text-danger-600">{state.fieldErrors.email[0]}</p>
                  )}
                </div>
                <SubmitButton />
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
