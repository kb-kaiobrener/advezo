import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Mail, MessageSquare, User } from 'lucide-react'
import { PasswordForm } from './password-form'
import { WhatsappClient } from '@/app/(workspace)/workspace/[id]/settings/whatsapp/whatsapp-client'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Configurações' }

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const email    = user?.email ?? ''
  const fullName = (user?.user_metadata?.full_name as string | undefined) ?? ''

  // Fetch role + workspace for conditional WhatsApp section
  const { data: member } = user
    ? await supabase
        .from('workspace_members')
        .select('role, workspace_id')
        .eq('user_id', user.id)
        .order('role', { ascending: false })
        .limit(1)
        .maybeSingle()
    : { data: null }

  const workspaceId = member?.workspace_id ?? null

  let whatsappConnections: {
    id: string; label: string | null; phone_number: string | null
    display_name: string | null; status: string; created_at: string; last_seen_at: string | null
  }[] = []

  if (workspaceId) {
    const admin = createAdminClient()
    const { data } = await admin
      .from('whatsapp_connections')
      .select('id, label, phone_number, display_name, status, created_at, last_seen_at')
      .eq('workspace_id', workspaceId)
      .order('created_at')
    whatsappConnections = data ?? []
  }

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle>Perfil</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {fullName && (
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100">
                <User className="h-4 w-4 text-zinc-500" />
              </span>
              <div>
                <p className="text-xs text-zinc-400">Nome</p>
                <p className="text-sm font-medium text-zinc-800">{fullName}</p>
              </div>
            </div>
          )}
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100">
              <Mail className="h-4 w-4 text-zinc-500" />
            </span>
            <div>
              <p className="text-xs text-zinc-400">Email</p>
              <p className="text-sm font-medium text-zinc-800">{email}</p>
            </div>
          </div>
          <p className="text-xs text-zinc-400">
            Para alterar seu email, entre em contato com o suporte.
          </p>
        </CardContent>
      </Card>

      {/* Password */}
      <Card>
        <CardHeader>
          <CardTitle>Segurança</CardTitle>
        </CardHeader>
        <CardContent>
          <PasswordForm />
        </CardContent>
      </Card>

      {/* WhatsApp */}
      {workspaceId && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              WhatsApp
            </CardTitle>
          </CardHeader>
          <CardContent>
            <WhatsappClient
              workspaceId={workspaceId}
              initialConnections={whatsappConnections}
            />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
