const GRAPH_VERSION = 'v21.0'
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`

// IOF (12.15%) applied on Meta Brazil prepaid ad spend
export const META_TAX_RATE = 0.1215

export interface BalanceResult {
  grossBalance: number     // in account currency (BRL)
  netBalance: number       // after META_TAX_RATE deduction (Meta only)
  currency: string
  hasPendingInvoice: boolean
  platform: 'meta' | 'google'
  error?: string
}

// ─── Meta prepaid balance ─────────────────────────────────────────────────────

export async function fetchMetaAccountBalance(
  accessToken: string,
  accountId: string,
): Promise<Omit<BalanceResult, 'platform'>> {
  const actId = accountId.startsWith('act_') ? accountId : `act_${accountId}`

  const params = new URLSearchParams({
    fields: 'balance,currency,unsettled_balance',
    access_token: accessToken,
  })

  const res = await fetch(`${GRAPH_BASE}/${actId}?${params}`)
  const data = await res.json() as {
    balance?: string
    currency?: string
    unsettled_balance?: string | { amount?: string; currency?: string }
    error?: { message?: string }
  }

  if (!res.ok || data.error) {
    throw new Error(data.error?.message ?? `Meta Balance API error: ${res.status}`)
  }

  // balance is in account currency minor units (centavos for BRL)
  const balanceCents = parseInt(data.balance ?? '0', 10)
  const grossBalance = balanceCents / 100
  const netBalance = grossBalance * (1 - META_TAX_RATE)

  // unsettled_balance can be a string or an object with amount + currency
  const unsettledRaw = data.unsettled_balance
  const unsettledCents =
    typeof unsettledRaw === 'object' && unsettledRaw !== null
      ? parseInt(unsettledRaw.amount ?? '0', 10)
      : parseInt(String(unsettledRaw ?? '0'), 10)

  return {
    grossBalance,
    netBalance,
    currency: data.currency ?? 'BRL',
    hasPendingInvoice: unsettledCents > 0,
  }
}

// ─── Google available budget (from synced DB data) ───────────────────────────

export function computeGoogleBalance(account: {
  monthly_budget: number | null
  monthly_spend: number | null
  account_currency: string | null
}): Omit<BalanceResult, 'platform'> {
  const budget = account.monthly_budget ?? 0
  const spent = account.monthly_spend ?? 0
  const available = Math.max(0, budget - spent)

  return {
    grossBalance: available,
    netBalance: available,  // no tax adjustment for Google
    currency: account.account_currency ?? 'BRL',
    hasPendingInvoice: false,
  }
}
