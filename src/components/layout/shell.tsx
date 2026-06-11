import * as React from 'react'
import { Sidebar } from './sidebar'
import { Header } from './header'

interface ShellProps {
  children: React.ReactNode
  role: 'super_admin' | 'owner'
  workspaceId?: string
  workspaceName?: string
  pageTitle: string
  pageSubtitle?: string
  headerActions?: React.ReactNode
  userEmail?: string
  userName?: string
  alertCount?: number
  monitorHref?: string
}

export function Shell({
  children,
  role,
  workspaceId,
  workspaceName,
  pageTitle,
  pageSubtitle,
  headerActions,
  userEmail,
  userName,
  alertCount,
  monitorHref,
}: ShellProps) {
  return (
    <div className="flex h-screen overflow-hidden bg-zinc-50">
      <Sidebar
        role={role}
        workspaceId={workspaceId}
        workspaceName={workspaceName}
      />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header
          title={pageTitle}
          subtitle={pageSubtitle}
          userEmail={userEmail}
          userName={userName}
          alertCount={alertCount}
          monitorHref={monitorHref}
          actions={headerActions}
        />
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
