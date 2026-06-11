import Link from 'next/link'
import { LogOut, FileText } from 'lucide-react'
import { signOutAction } from '@/lib/actions/auth'

interface ClientShellProps {
  clientName: string
  userEmail: string
  children: React.ReactNode
}

export function ClientShell({ clientName, userEmail, children }: ClientShellProps) {
  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col">
      <header className="sticky top-0 z-40 h-14 border-b border-zinc-200 bg-white flex items-center gap-3 px-5">
        <Link href="/client/reports" className="flex items-center gap-2 shrink-0">
          <AdvezoMark />
          <span className="text-sm font-semibold tracking-wide text-zinc-900">Advezo</span>
        </Link>

        <div className="h-5 w-px bg-zinc-200 mx-1" />

        <div className="flex items-center gap-1.5 text-sm text-zinc-500 min-w-0">
          <FileText className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{clientName}</span>
        </div>

        <div className="ml-auto flex items-center gap-4">
          <span className="hidden sm:block text-xs text-zinc-400 truncate max-w-[200px]">{userEmail}</span>

          <form action={signOutAction}>
            <button
              type="submit"
              className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-danger-600 transition-colors"
              aria-label="Sair"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:block">Sair</span>
            </button>
          </form>
        </div>
      </header>

      <main className="flex-1">
        {children}
      </main>

      <footer className="py-3 text-center text-xs text-zinc-300 border-t border-zinc-100 bg-white">
        © {new Date().getFullYear()} Advezo · Portal do Cliente
      </footer>
    </div>
  )
}

function AdvezoMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 40 40" fill="none" aria-hidden>
      <circle cx="20" cy="20" r="16" stroke="#6366f1" strokeWidth="3" />
      <path
        d="M20 8 A12 12 0 0 1 32 20"
        stroke="#6366f1"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="32" cy="20" r="2.5" fill="#6366f1" />
    </svg>
  )
}
