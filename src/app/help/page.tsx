import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ExternalLink, BookOpen, MessageCircle, FileQuestion } from 'lucide-react'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Ajuda' }

const FAQ = [
  {
    q: 'Como criar um novo workspace?',
    a: 'Acesse Dashboard → Workspaces e clique em "Novo workspace". Preencha o nome e confirme. O workspace ficará ativo imediatamente.',
  },
  {
    q: 'Como adicionar um cliente ao workspace?',
    a: 'Dentro do workspace, acesse a seção Clientes e clique em "Novo cliente". Informe nome, email e plataformas. O cliente receberá um convite por email.',
  },
  {
    q: 'Como conectar uma conta de anúncios?',
    a: 'Na página do cliente, clique em "Conectar conta" e escolha a plataforma (Meta ou Google). Você será redirecionado para autorizar o acesso.',
  },
  {
    q: 'Como configurar relatórios via WhatsApp?',
    a: 'No workspace, acesse Configurações → WhatsApp e conecte uma instância. Em seguida, configure a frequência e destinatário em cada cliente.',
  },
  {
    q: 'O que significa o status "Token expirado"?',
    a: 'O token de acesso da conta de anúncios expirou e a sincronização parou. Reconecte a conta seguindo o fluxo de autorização OAuth novamente.',
  },
  {
    q: 'Como reconhecer um alerta?',
    a: 'Acesse a seção Monitor, localize o alerta e clique em "Reconhecer". O alerta sairá da contagem no badge do sino.',
  },
]

const LINKS = [
  {
    label: 'Documentação da API Meta',
    description: 'Referência completa da API de Marketing da Meta.',
    href: 'https://developers.facebook.com/docs/marketing-api',
    icon: ExternalLink,
  },
  {
    label: 'Google Ads API',
    description: 'Guias e referência da API do Google Ads.',
    href: 'https://developers.google.com/google-ads/api/docs/start',
    icon: ExternalLink,
  },
  {
    label: 'Documentação do Supabase',
    description: 'Banco de dados, autenticação e storage.',
    href: 'https://supabase.com/docs',
    icon: BookOpen,
  },
]

export default function HelpPage() {
  return (
    <div className="p-6 space-y-6 max-w-3xl">
      {/* FAQ */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileQuestion className="h-4 w-4 text-zinc-400" />
            Perguntas Frequentes
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-zinc-100">
          {FAQ.map((item, i) => (
            <div key={i} className="py-4 first:pt-0 last:pb-0">
              <p className="text-sm font-medium text-zinc-800">{item.q}</p>
              <p className="mt-1 text-sm text-zinc-500 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Links */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-zinc-400" />
            Links Úteis
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-zinc-100">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0 group"
            >
              <div>
                <p className="text-sm font-medium text-zinc-800 group-hover:text-brand-600 transition-colors">
                  {link.label}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">{link.description}</p>
              </div>
              <link.icon className="h-4 w-4 text-zinc-300 group-hover:text-brand-400 shrink-0 mt-0.5 transition-colors" />
            </a>
          ))}
        </CardContent>
      </Card>

      {/* Contact */}
      <p className="text-xs text-zinc-400 text-center">
        Não encontrou o que procurava?{' '}
        <a
          href="mailto:suporte@advezo.com.br"
          className="text-brand-600 hover:underline"
        >
          Entre em contato com o suporte
        </a>
        .
      </p>
    </div>
  )
}
