import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ClientShell } from '@/components/layout/client-shell'

export default async function ClientGroupLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: clientRecord } = await supabase
    .from('clients')
    .select('name')
    .eq('auth_user_id', user.id)
    .single()

  return (
    <ClientShell clientName={clientRecord?.name ?? ''} userEmail={user.email ?? ''}>
      {children}
    </ClientShell>
  )
}
