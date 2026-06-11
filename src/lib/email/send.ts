import { Resend } from 'resend'

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null

const FROM = process.env.RESEND_FROM_EMAIL ?? 'Advezo <noreply@advezo.com.br>'
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'

export type EmailPayload =
  | { type: 'invitation'; to: string; name: string; workspaceName: string; token: string; role: 'owner' | 'client' }
  | { type: 'password_reset'; to: string; resetLink: string }

export async function sendEmail(payload: EmailPayload): Promise<void> {
  const { html, subject, to } = buildEmail(payload)

  if (!resend) {
    console.log(`[EMAIL] ${subject} → ${to}`)
    if (payload.type === 'invitation') {
      console.log(`[EMAIL] Invite link: ${APP_URL}/accept-invitation?token=${payload.token}`)
    }
    return
  }

  const { error } = await resend.emails.send({ from: FROM, to, subject, html })
  if (error) {
    console.error('[EMAIL] Failed to send:', error)
    throw new Error('Falha ao enviar email. Tente novamente.')
  }
}

function buildEmail(payload: EmailPayload): { html: string; subject: string; to: string } {
  if (payload.type === 'invitation') {
    const link = `${APP_URL}/accept-invitation?token=${payload.token}`
    const roleLabel = payload.role === 'owner' ? 'gestor responsável' : 'cliente'
    const subject =
      payload.role === 'owner'
        ? `Você foi convidado para gerenciar ${payload.workspaceName} no Advezo`
        : `Acesse seus relatórios no Advezo — ${payload.workspaceName}`

    const html = `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px 24px">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:24px">
          <span style="font-size:18px;font-weight:700;color:#18181b;letter-spacing:.05em">ADVEZO</span>
        </div>
        <h1 style="font-size:20px;font-weight:600;color:#18181b;margin:0 0 12px">Olá, ${payload.name || 'novo usuário'}!</h1>
        <p style="color:#52525b;line-height:1.6;margin:0 0 24px">
          Você foi convidado como <strong>${roleLabel}</strong> no workspace
          <strong>${payload.workspaceName}</strong>.
          Clique no botão abaixo para configurar sua senha e acessar a plataforma.
        </p>
        <a href="${link}" style="display:inline-block;background:#6366f1;color:#fff;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px;text-decoration:none">
          Criar minha senha
        </a>
        <p style="color:#a1a1aa;font-size:12px;margin-top:24px;line-height:1.5">
          Este link expira em 48 horas. Se você não esperava este convite, ignore este email.
        </p>
      </div>
    `
    return { html, subject, to: payload.to }
  }

  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px 24px">
      <h1 style="font-size:20px;font-weight:600;color:#18181b">Redefinição de senha</h1>
      <p style="color:#52525b;line-height:1.6">
        Clique no link abaixo para redefinir sua senha do Advezo. O link expira em 1 hora.
      </p>
      <a href="${payload.resetLink}" style="display:inline-block;background:#6366f1;color:#fff;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px;text-decoration:none">
        Redefinir senha
      </a>
    </div>
  `
  return { html, subject: 'Redefinição de senha — Advezo', to: payload.to }
}
