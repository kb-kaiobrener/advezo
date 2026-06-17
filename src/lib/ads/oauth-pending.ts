import { encryptToken, decryptToken } from './crypto'
import type { OAuthTokens } from './types'

export const META_PENDING_COOKIE   = 'meta-oauth-pending'
export const GOOGLE_PENDING_COOKIE = 'google-oauth-pending'
export const PENDING_MAX_AGE       = 600 // 10 minutes

export interface PendingOAuth {
  clientId:        string
  workspaceId:     string
  accessToken_enc: string
  refreshToken_enc: string | null
  tokenExpiresAt:  string | null
  tokenScope:      string | null
}

export function encodePending(
  clientId: string,
  workspaceId: string,
  tokens: OAuthTokens,
): string {
  const data: PendingOAuth = {
    clientId,
    workspaceId,
    accessToken_enc:  encryptToken(tokens.accessToken),
    refreshToken_enc: tokens.refreshToken ? encryptToken(tokens.refreshToken) : null,
    tokenExpiresAt:   tokens.expiresAt?.toISOString() ?? null,
    tokenScope:       tokens.scope ?? null,
  }
  return Buffer.from(JSON.stringify(data)).toString('base64url')
}

export function decodePending(value: string): PendingOAuth | null {
  try {
    return JSON.parse(Buffer.from(value, 'base64url').toString()) as PendingOAuth
  } catch {
    return null
  }
}

export function decryptPending(pending: PendingOAuth): OAuthTokens {
  return {
    accessToken:  decryptToken(pending.accessToken_enc),
    refreshToken: pending.refreshToken_enc ? decryptToken(pending.refreshToken_enc) : undefined,
    expiresAt:    pending.tokenExpiresAt ? new Date(pending.tokenExpiresAt) : undefined,
    scope:        pending.tokenScope ?? undefined,
  }
}

export const PENDING_COOKIE_OPTS = {
  path:     '/' as const,
  httpOnly: true,
  sameSite: 'lax' as const,
  maxAge:   PENDING_MAX_AGE,
}
