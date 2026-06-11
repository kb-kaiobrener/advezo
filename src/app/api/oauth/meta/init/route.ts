import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { signState } from '@/lib/ads/crypto'
import { getMetaOAuthUrl } from '@/lib/ads/meta'

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl
  const clientId = searchParams.get('clientId')
  const workspaceId = searchParams.get('workspaceId')
  const returnTo = searchParams.get('returnTo') ?? `/workspace/${workspaceId}/clients/${clientId}`

  if (!clientId || !workspaceId) {
    return NextResponse.json({ error: 'Missing clientId or workspaceId' }, { status: 400 })
  }

  // Validate user is authorized for this workspace
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(new URL('/login', request.url))

  const { data: member } = await supabase
    .from('workspace_members')
    .select('role')
    .eq('user_id', user.id)
    .eq('workspace_id', workspaceId)
    .single()

  if (!member || (member.role !== 'owner' && member.role !== 'super_admin')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
  }

  const state = signState(
    { clientId, workspaceId, returnTo, issuedAt: Date.now() },
    process.env.META_APP_SECRET!,
  )

  return NextResponse.redirect(getMetaOAuthUrl(state))
}
