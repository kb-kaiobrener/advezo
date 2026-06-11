'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Building2,
  Users,
  TrendingUp,
  FileText,
  Megaphone,
  MessageSquare,
  MousePointerClick,
  Settings,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface NavItem {
  label: string
  href: string
  icon: React.ElementType
}

interface SidebarProps {
  role: 'super_admin' | 'owner'
  workspaceId?: string
  workspaceName?: string
}

function getNavItems(role: 'super_admin' | 'owner', workspaceId?: string): NavItem[] {
  if (role === 'super_admin') {
    return [
      { label: 'Dashboard',   href: '/dashboard',             icon: LayoutDashboard },
      { label: 'Workspaces',  href: '/dashboard/workspaces',  icon: Building2 },
      { label: 'Monitor',     href: '/dashboard/monitor',     icon: TrendingUp },
      { label: 'Relatórios',  href: '/dashboard/reports',     icon: FileText },
    ]
  }

  const base = `/workspace/${workspaceId}`
  return [
    { label: 'Overview',   href: base,                    icon: LayoutDashboard },
    { label: 'Clientes',   href: `${base}/clients`,       icon: Users },
    { label: 'Monitor',    href: `${base}/monitor`,       icon: TrendingUp },
    { label: 'Relatórios', href: `${base}/reports`,       icon: FileText },
    { label: 'Campanhas',  href: `${base}/campaigns`,            icon: Megaphone },
    { label: 'Leads',      href: `${base}/leads`,                icon: MousePointerClick },
    { label: 'WhatsApp',   href: `${base}/settings/whatsapp`,    icon: MessageSquare },
  ]
}

export function Sidebar({ role, workspaceId, workspaceName }: SidebarProps) {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = React.useState(false)
  const navItems = getNavItems(role, workspaceId)

  React.useEffect(() => {
    const stored = localStorage.getItem('advezo-sidebar-collapsed')
    if (stored === 'true') setCollapsed(true)
  }, [])

  const toggleCollapsed = () => {
    const next = !collapsed
    setCollapsed(next)
    localStorage.setItem('advezo-sidebar-collapsed', String(next))
  }

  return (
    <aside
      className={cn(
        'relative flex h-full flex-col border-r border-zinc-200 bg-white transition-all duration-200',
        collapsed ? 'w-16' : 'w-60'
      )}
    >
      {/* Logo */}
      <div className="flex h-14 items-center border-b border-zinc-100 px-4">
        <Link href="/" className="flex items-center gap-2 min-w-0">
          <AdvezoMark />
          {!collapsed && (
            <span className="text-sm font-semibold tracking-wider text-zinc-900 uppercase">
              Advezo
            </span>
          )}
        </Link>
      </div>

      {/* Workspace label (owner only) */}
      {!collapsed && role === 'owner' && workspaceName && (
        <div className="px-4 py-2 border-b border-zinc-100">
          <p className="text-xs text-zinc-400 truncate">{workspaceName}</p>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3">
        <ul className="space-y-0.5 px-2">
          {navItems.map((item) => {
            const isActive =
              item.href === '/dashboard'
                ? pathname === '/dashboard'
                : pathname.startsWith(item.href)

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    'group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors',
                    isActive
                      ? 'bg-brand-50 text-brand-600 font-medium'
                      : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-800'
                  )}
                  title={collapsed ? item.label : undefined}
                >
                  <item.icon
                    className={cn(
                      'h-4 w-4 shrink-0',
                      isActive ? 'text-brand-500' : 'text-zinc-400 group-hover:text-zinc-600'
                    )}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                  {isActive && !collapsed && (
                    <span className="ml-auto h-4 w-0.5 rounded-full bg-brand-500" />
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Bottom */}
      <div className="border-t border-zinc-100 py-3 px-2 space-y-0.5">
        <Link
          href="/settings"
          className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700 transition-colors"
          title={collapsed ? 'Configurações' : undefined}
        >
          <Settings className="h-4 w-4 shrink-0" />
          {!collapsed && 'Configurações'}
        </Link>
        <Link
          href="/help"
          className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700 transition-colors"
          title={collapsed ? 'Ajuda' : undefined}
        >
          <HelpCircle className="h-4 w-4 shrink-0" />
          {!collapsed && 'Ajuda'}
        </Link>
      </div>

      {/* Collapse toggle */}
      <button
        onClick={toggleCollapsed}
        className="absolute -right-3 top-16 flex h-6 w-6 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-400 shadow-xs hover:text-zinc-700 transition-colors"
        aria-label={collapsed ? 'Expandir sidebar' : 'Colapsar sidebar'}
      >
        {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
      </button>
    </aside>
  )
}

function AdvezoMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <circle cx="10" cy="10" r="8" stroke="#6366f1" strokeWidth="2" />
      <path
        d="M10 4 A6 6 0 0 1 16 10"
        stroke="#6366f1"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="16" cy="10" r="1.5" fill="#6366f1" />
    </svg>
  )
}
