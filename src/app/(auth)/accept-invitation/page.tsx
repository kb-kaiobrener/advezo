import type { Metadata } from 'next'
import { AcceptInvitationForm } from './form'

export const metadata: Metadata = { title: 'Aceitar Convite' }

export default async function AcceptInvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const { token } = await searchParams

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
        <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-8 shadow-sm text-center">
          <p className="text-sm font-medium text-danger-600">Link de convite inválido.</p>
          <p className="mt-1 text-xs text-zinc-400">Solicite um novo convite ao seu gestor.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <span className="text-xl font-bold tracking-wider text-zinc-900 uppercase">Advezo</span>
          <h1 className="mt-4 text-2xl font-semibold text-zinc-900">Configure sua senha</h1>
          <p className="mt-1.5 text-sm text-zinc-500">
            Crie uma senha para acessar a plataforma.
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
          <AcceptInvitationForm token={token} />
        </div>
      </div>
    </div>
  )
}
