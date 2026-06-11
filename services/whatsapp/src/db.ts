import { createClient } from '@supabase/supabase-js'

// Required env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
export const supabase = createClient(
  process.env.SUPABASE_URL ?? '',
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
)
