'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

const LoginSchema = z.object({
  email:    z.string().email('Email inválido'),
  password: z.string().min(1, 'Senha obrigatória'),
})

export interface AuthActionState {
  error: string | null
  fieldErrors?: Record<string, string[]>
  success?: boolean
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const raw = {
    email:    formData.get('email'),
    password: formData.get('password'),
  }

  const result = LoginSchema.safeParse(raw)
  if (!result.success) {
    return {
      error: null,
      fieldErrors: result.error.flatten().fieldErrors as Record<string, string[]>,
    }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(result.data)

  if (error) {
    return { error: 'Email ou senha inválidos. Verifique suas credenciais.' }
  }

  revalidatePath('/', 'layout')
  return { error: null, success: true }
}

export async function signOutAction() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}

const ResetPasswordSchema = z.object({
  email: z.string().email('Email inválido'),
})

export async function resetPasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const raw = { email: formData.get('email') }
  const result = ResetPasswordSchema.safeParse(raw)

  if (!result.success) {
    return { error: null, fieldErrors: result.error.flatten().fieldErrors as Record<string, string[]> }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(result.data.email, {
    redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback?next=/reset-password/confirm`,
  })

  if (error) {
    return { error: 'Não foi possível enviar o email. Tente novamente.' }
  }

  return { error: null }
}

const UpdatePasswordSchema = z.object({
  password: z.string().min(8, 'A senha deve ter pelo menos 8 caracteres'),
})

export async function updatePasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const raw = { password: formData.get('password') }
  const result = UpdatePasswordSchema.safeParse(raw)

  if (!result.success) {
    return { error: null, fieldErrors: result.error.flatten().fieldErrors as Record<string, string[]> }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({ password: result.data.password })

  if (error) {
    return { error: 'Não foi possível atualizar a senha. O link pode ter expirado.' }
  }

  redirect('/')
}
