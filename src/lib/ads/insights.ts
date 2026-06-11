const GRAPH_VERSION = 'v21.0'
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`
const GOOGLE_ADS_BASE = 'https://googleads.googleapis.com/v18'

export interface WeeklyStats {
  weekIndex: number  // 0 = oldest (reference)
  label: string
  spend: number
  impressions: number
  clicks: number
  cpc: number
  cpm: number
}

function fmtWeekLabel(startIso: string, endIso?: string): string {
  const fmt = (d: string) => {
    const parts = d.split('-')
    return `${parts[2]}/${parts[1]}`
  }
  if (endIso) return `${fmt(startIso)}–${fmt(endIso)}`
  const end = new Date(startIso)
  end.setDate(end.getDate() + 6)
  return `${fmt(startIso)}–${fmt(end.toISOString().split('T')[0])}`
}

// ─── Meta ─────────────────────────────────────────────────────────────────────

export async function metaFetchWeeklyInsights(
  accessToken: string,
  accountId: string,
): Promise<WeeklyStats[]> {
  const actId = accountId.startsWith('act_') ? accountId : `act_${accountId}`

  const params = new URLSearchParams({
    fields: 'spend,impressions,clicks,cpc,cpm,date_start,date_stop',
    time_increment: '7',
    date_preset: 'last_28_days',
    level: 'account',
    access_token: accessToken,
  })

  const res = await fetch(`${GRAPH_BASE}/${actId}/insights?${params}`)
  const data = await res.json() as {
    data?: Array<{
      spend?: string
      impressions?: string
      clicks?: string
      cpc?: string
      cpm?: string
      date_start?: string
      date_stop?: string
    }>
    error?: { message?: string }
  }

  if (!res.ok || data.error) {
    throw new Error(data.error?.message ?? `Meta Insights API error: ${res.status}`)
  }

  const rows = [...(data.data ?? [])]

  // Ensure we always return exactly 4 weeks (pad with empty if < 4)
  while (rows.length < 4) rows.unshift({})

  return rows.slice(-4).map((row, i) => ({
    weekIndex: i,
    label: row.date_start && row.date_stop
      ? fmtWeekLabel(row.date_start, row.date_stop)
      : `Semana ${i + 1}`,
    spend: parseFloat(row.spend ?? '0'),
    impressions: parseInt(row.impressions ?? '0', 10),
    clicks: parseInt(row.clicks ?? '0', 10),
    cpc: parseFloat(row.cpc ?? '0'),
    cpm: parseFloat(row.cpm ?? '0'),
  }))
}

// ─── Google ───────────────────────────────────────────────────────────────────

export async function googleFetchWeeklyInsights(
  accessToken: string,
  customerId: string,
): Promise<WeeklyStats[]> {
  const cid = customerId.replace(/-/g, '')
  const url = `${GOOGLE_ADS_BASE}/customers/${cid}/googleAds:search`

  const query = [
    'SELECT',
    '  segments.week,',
    '  metrics.cost_micros,',
    '  metrics.impressions,',
    '  metrics.clicks',
    'FROM campaign',
    'WHERE segments.date DURING LAST_28_DAYS',
    'ORDER BY segments.week ASC',
  ].join('\n')

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'developer-token': process.env.GOOGLE_ADS_DEVELOPER_TOKEN ?? '',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query }),
  })

  const data = await res.json() as {
    results?: Array<{
      segments?: { week?: string }
      metrics?: { costMicros?: string; impressions?: string; clicks?: string }
    }>
    error?: { message?: string; details?: unknown[] }
  }

  if (!res.ok) {
    const msg = data.error?.message ?? `Google Ads Insights error: ${res.status}`
    throw new Error(msg)
  }

  // Aggregate by week (one row per campaign × week → collapse to account level)
  const weekMap = new Map<string, { spend: number; impressions: number; clicks: number }>()

  for (const row of data.results ?? []) {
    const week = row.segments?.week ?? ''
    const cur = weekMap.get(week) ?? { spend: 0, impressions: 0, clicks: 0 }
    weekMap.set(week, {
      spend: cur.spend + Number(row.metrics?.costMicros ?? 0) / 1_000_000,
      impressions: cur.impressions + Number(row.metrics?.impressions ?? 0),
      clicks: cur.clicks + Number(row.metrics?.clicks ?? 0),
    })
  }

  const sorted = Array.from(weekMap.entries())
    .filter(([w]) => w !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-4)

  // Pad to 4 weeks
  while (sorted.length < 4) {
    sorted.unshift(['', { spend: 0, impressions: 0, clicks: 0 }])
  }

  return sorted.map(([week, stats], i) => ({
    weekIndex: i,
    label: week ? fmtWeekLabel(week) : `Semana ${i + 1}`,
    spend: stats.spend,
    impressions: stats.impressions,
    clicks: stats.clicks,
    cpc: stats.clicks > 0 ? stats.spend / stats.clicks : 0,
    cpm: stats.impressions > 0 ? (stats.spend / stats.impressions) * 1000 : 0,
  }))
}
