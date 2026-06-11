import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: workspaceId } = await params
  const supabase = await createClient()

  const { data: clients, error } = await supabase
    .from('clients')
    .select('id, name')
    .eq('workspace_id', workspaceId)
    .eq('status', 'active')
    .order('name')

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ clients })
}
