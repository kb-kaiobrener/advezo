// Meta OAuth redirects to this URL (META_REDIRECT_URI env var).
// The full callback logic lives in /api/oauth/meta/callback — re-exported here
// so that both the registered redirect_uri and the API path are consistent.
export { GET } from '@/app/api/oauth/meta/callback/route'
