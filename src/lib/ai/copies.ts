export type CreativeType = 'video' | 'static'
export type Objective = 'conversion' | 'leads' | 'traffic' | 'engagement'

export interface ClientContext {
  niche: string | null
  product: string | null
  targetAudience: string | null
  toneOfVoice: string | null
  differentials: string | null
}

export interface VideoVariation {
  hook: string
  development: string
  cta: string
}

export interface StaticVariation {
  headline: string
  body: string
  cta: string
}

export type CopyVariation = VideoVariation | StaticVariation

export const COPY_SYSTEM_PROMPT = `Você é um copywriter brasileiro especializado em marketing digital e performance de anúncios.
Você escreve copies persuasivos, diretos e adaptados ao público brasileiro.
Responda APENAS com JSON válido, sem markdown, sem explicações, sem texto fora do JSON.
Sempre gere exatamente 3 variações.`

const OBJECTIVE_LABELS: Record<Objective, string> = {
  conversion: 'conversão (venda direta)',
  leads: 'captação de leads (formulário/WhatsApp)',
  traffic: 'tráfego (cliques para site/landing page)',
  engagement: 'engajamento (curtidas, comentários, compartilhamentos)',
}

export function buildCopyPrompt(
  context: ClientContext,
  creativeType: CreativeType,
  objective: Objective,
): string {
  const contextLines = [
    context.niche && `- Nicho: ${context.niche}`,
    context.product && `- Produto/Serviço: ${context.product}`,
    context.targetAudience && `- Público-alvo: ${context.targetAudience}`,
    context.toneOfVoice && `- Tom de voz: ${context.toneOfVoice}`,
    context.differentials && `- Diferenciais: ${context.differentials}`,
  ].filter(Boolean).join('\n')

  const objectiveLabel = OBJECTIVE_LABELS[objective]

  if (creativeType === 'video') {
    return `Gere 3 roteiros de copy para anúncio em VÍDEO com objetivo de ${objectiveLabel}.

Contexto do negócio:
${contextLines || '(sem contexto adicional)'}

Cada roteiro deve ter:
- hook: frase de abertura impactante (primeiros 3 segundos, máx 15 palavras)
- development: desenvolvimento do argumento (2-4 frases)
- cta: chamada para ação clara e direta (máx 10 palavras)

Responda exatamente neste formato JSON:
{"variations":[{"hook":"...","development":"...","cta":"..."},{"hook":"...","development":"...","cta":"..."},{"hook":"...","development":"...","cta":"..."}]}`
  }

  return `Gere 3 copies para anúncio ESTÁTICO (imagem/carrossel) com objetivo de ${objectiveLabel}.

Contexto do negócio:
${contextLines || '(sem contexto adicional)'}

Cada copy deve ter:
- headline: título principal impactante (máx 8 palavras)
- body: texto principal persuasivo (2-3 frases)
- cta: chamada para ação (máx 5 palavras, ex: "Compre agora", "Saiba mais")

Responda exatamente neste formato JSON:
{"variations":[{"headline":"...","body":"...","cta":"..."},{"headline":"...","body":"...","cta":"..."},{"headline":"...","body":"...","cta":"..."}]}`
}
