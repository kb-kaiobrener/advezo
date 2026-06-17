// Google Ads OAuth redirects to this URL (GOOGLE_ADS_REDIRECT_URI env var).
// The full callback logic lives in /api/oauth/google/callback — re-exported here
// so that both the registered redirect_uri and the API path are consistent.
export { GET } from '@/app/api/oauth/google/callback/route'
