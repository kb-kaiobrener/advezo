// ─── Shared types for ads platform adapters ─────────────────────────────────

export interface OAuthTokens {
  accessToken: string
  refreshToken?: string
  expiresAt?: Date
  scope?: string
}

export interface AdAccountInfo {
  externalId: string          // e.g. "act_123456789" (Meta) or "1234567890" (Google)
  name: string
  status: AdAccountStatus
  currency?: string
  timezone?: string
  monthlySpend?: number       // in account currency
  monthlyBudget?: number
  loginCustomerId?: string    // Google MCC customer ID when account is a child of a manager
}

export type AdAccountStatus = 'active' | 'expired' | 'error' | 'pending' | 'disconnected'

export interface Campaign {
  externalId: string
  name: string
  status: CampaignStatus
  objective?: string
  dailyBudget?: number
  lifetimeBudget?: number
  startDate?: string          // ISO date YYYY-MM-DD
  endDate?: string
  platformData?: Record<string, unknown>
}

export type CampaignStatus = 'active' | 'paused' | 'archived' | 'deleted' | 'unknown'

export interface AdGroup {
  externalId: string
  campaignExternalId: string
  name: string
  status: 'active' | 'paused' | 'removed' | 'unknown'
  defaultCpcMicros?: number
}

export interface DailyStat {
  campaignExternalId: string
  date: string                // ISO date YYYY-MM-DD
  spend: number
  impressions: number
  clicks: number
  conversions: number
  platformData?: Record<string, unknown>
}

export type SyncErrorType =
  | 'token_expired'
  | 'quota_exceeded'
  | 'account_suspended'
  | 'permission_denied'
  | 'network_error'
  | 'unknown'

export interface ClassifiedError {
  type: SyncErrorType
  message: string
}

export function classifyError(error: unknown): ClassifiedError {
  const msg = error instanceof Error ? error.message : String(error)
  const low = msg.toLowerCase()
  if (low.includes('token') || low.includes('expired') || low.includes('invalid_grant') || low.includes('190')) {
    return { type: 'token_expired', message: 'Token expirado. Reconecte a conta para continuar sincronizando.' }
  }
  if (low.includes('quota') || low.includes('rate_limit') || low.includes('17') || low.includes('rate exceeded')) {
    return { type: 'quota_exceeded', message: 'Cota da API excedida. O sistema tentará novamente em breve.' }
  }
  if (low.includes('suspend') || low.includes('disabled') || low.includes('account_disabled')) {
    return { type: 'account_suspended', message: 'Conta suspensa ou desabilitada na plataforma.' }
  }
  if (low.includes('permission') || low.includes('403') || low.includes('unauthorized')) {
    return { type: 'permission_denied', message: 'Permissão insuficiente. Verifique as permissões da conta.' }
  }
  if (low.includes('network') || low.includes('timeout') || low.includes('econnrefused')) {
    return { type: 'network_error', message: 'Erro de rede. O sistema tentará novamente.' }
  }
  return { type: 'unknown', message: msg.slice(0, 300) }
}

// Human-readable descriptions for each error type (for UI display)
export const ERROR_TYPE_ACTIONS: Record<SyncErrorType, string> = {
  token_expired: 'Reconectar conta',
  quota_exceeded: 'Aguardar — limite automático',
  account_suspended: 'Verificar conta na plataforma',
  permission_denied: 'Verificar permissões',
  network_error: 'Aguardar — reintento automático',
  unknown: 'Contatar suporte',
}
