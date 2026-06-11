import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Workspace' }

export default function WorkspacePage() {
  return (
    <div className="p-6">
      <div className="rounded-lg border border-zinc-200 bg-white p-8 text-center">
        <p className="text-sm text-zinc-500">
          Dashboard do workspace — disponível no Epic 4.
        </p>
      </div>
    </div>
  )
}
