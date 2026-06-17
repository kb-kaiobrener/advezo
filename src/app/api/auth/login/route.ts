import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'

const LoginSchema = z.object({
  email:    z.string().email('Email inválido'),
  password: z.string().min(1, 'Senha obrigatória'),
})

export async function POST(request: NextRequest) {
  let body: unknown
  try { body = await request.json() }
  catch { return NextResponse.json({ error: 'Requisição inválida' }, { status: 400 }) }

  const result = LoginSchema.safeParse(body)
  if (!result.success) {
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
  }

  const { email, password } = result.data

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
  )

  const { data, error } = await supabase.auth.signInWithPassword({ email, password })

  if (error || !data.session) {
    return NextResponse.json(
      { error: 'Email ou senha inválidos. Verifique suas credenciais.' },
      { status: 401 }
    )
  }

  const { session } = data

  // Encode in @supabase/ssr base64url format: "base64-" + base64url(JSON.stringify(session))
  const sessionJson = JSON.stringify(session)
  const b64url = Buffer.from(sessionJson)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
  const cookieValue = `base64-${b64url}`

  const projectRef = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0]
  const cookieName = `sb-${projectRef}-auth-token`

  const cookieOptions = {
    path:     '/' as const,
    httpOnly: false,
    sameSite: 'lax' as const,
    maxAge:   session.expires_in ?? 3600,
  }

  // next/headers is the Next.js-recommended API for setting cookies in Route Handlers.
  const cookieStore = await cookies()
  cookieStore.set(cookieName, cookieValue, cookieOptions)

  // Belt-and-suspenders: also set directly on the response.
  const res = NextResponse.json({ success: true })
  res.cookies.set(cookieName, cookieValue, cookieOptions)

  return res
}
