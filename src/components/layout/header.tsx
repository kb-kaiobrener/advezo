'use client'

import * as React from 'react'
import Link from 'next/link'
import { Bell, ChevronDown, LogOut, Settings, User } from 'lucide-react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { cn, getInitials } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

interface HeaderProps {
  title: string
  subtitle?: string
  userEmail?: string
  userName?: string
  alertCount?: number
  monitorHref?: string
  actions?: React.ReactNode
}

export function Header({
  title,
  subtitle,
  userEmail,
  userName,
  alertCount = 0,
  monitorHref,
  actions,
}: HeaderProps) {
  const router = useRouter()

  async function handleSignOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  const displayName = userName || userEmail?.split('@')[0] || 'Usuário'
  const initials = getInitials(displayName)

  return (
    <header className="flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-6">
      <div className="min-w-0">
        <h1 className="text-sm font-semibold text-zinc-900 truncate">{title}</h1>
        {subtitle && (
          <p className="text-xs text-zinc-500 truncate">{subtitle}</p>
        )}
      </div>

      <div className="flex items-center gap-2">
        {actions}

        {/* Notifications */}
        {alertCount > 0 ? (
          <Link
            href={monitorHref ?? '#'}
            className="relative flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 transition-colors"
            aria-label={`${alertCount} alerta${alertCount !== 1 ? 's' : ''} ativo${alertCount !== 1 ? 's' : ''}`}
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-1 top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-danger-500 text-[9px] font-bold text-white">
              {alertCount > 9 ? '9+' : alertCount}
            </span>
          </Link>
        ) : (
          <button
            className="relative flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 transition-colors"
            aria-label="Sem alertas"
          >
            <Bell className="h-4 w-4" />
          </button>
        )}

        {/* User menu */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              className={cn(
                'flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-zinc-700',
                'hover:bg-zinc-100 transition-colors focus-visible:outline-none',
                'focus-visible:ring-2 focus-visible:ring-brand-500/20'
              )}
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
                {initials}
              </span>
              <span className="hidden sm:block max-w-[120px] truncate text-xs font-medium">
                {displayName}
              </span>
              <ChevronDown className="h-3 w-3 text-zinc-400" />
            </button>
          </DropdownMenu.Trigger>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={4}
              className={cn(
                'z-50 min-w-[180px] rounded-lg border border-zinc-200 bg-white p-1 shadow-lg',
                'data-[state=open]:animate-in data-[state=closed]:animate-out',
                'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
                'data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
                'data-[side=bottom]:slide-in-from-top-2'
              )}
            >
              <div className="px-3 py-2 border-b border-zinc-100 mb-1">
                <p className="text-xs font-medium text-zinc-900 truncate">{displayName}</p>
                <p className="text-xs text-zinc-400 truncate">{userEmail}</p>
              </div>

              <DropdownMenu.Item asChild>
                <Link
                  href="/settings/profile"
                  className="flex items-center gap-2 rounded-md px-3 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100 cursor-pointer outline-none"
                >
                  <User className="h-3.5 w-3.5" />
                  Meu perfil
                </Link>
              </DropdownMenu.Item>

              <DropdownMenu.Item asChild>
                <Link
                  href="/settings"
                  className="flex items-center gap-2 rounded-md px-3 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100 cursor-pointer outline-none"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Configurações
                </Link>
              </DropdownMenu.Item>

              <DropdownMenu.Separator className="my-1 h-px bg-zinc-100" />

              <DropdownMenu.Item
                onSelect={handleSignOut}
                className="flex items-center gap-2 rounded-md px-3 py-1.5 text-xs text-danger-600 hover:bg-danger-50 cursor-pointer outline-none"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  )
}
