import { NextResponse, type NextRequest } from 'next/server'
import { syncAllAccounts } from '@/lib/ads/sync'
import { evaluateAlerts } from '@/lib/alerts/evaluate'

export async function POST(request: NextRequest): Promise<NextResponse> {
  const auth = request.headers.get('authorization')
  const expected = `Bearer ${process.env.CRON_SECRET}`

  if (!auth || auth !== expected) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const workspaceId = request.nextUrl.searchParams.get('workspaceId') ?? undefined

  try {
    const syncResult = await syncAllAccounts(workspaceId)
    const alertResult = await evaluateAlerts(workspaceId)
    return NextResponse.json({ ok: true, ...syncResult, alerts: alertResult })
  } catch (err) {
    console.error('[cron/sync-campaigns]', err)
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 })
  }
}
