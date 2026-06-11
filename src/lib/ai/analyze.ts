interface CampaignInput {
  id: string
  ad_account_id: string
  platform: string
  name: string
  status: string
  daily_budget: number | null
  lifetime_budget: number | null
}

interface AccountInput {
  id: string
  platform: string
  account_name: string | null
  external_account_id: string
}

interface StatsInput {
  spend: number
  impressions: number
  clicks: number
  conversions: number
}

export interface AnalysisPromptInput {
  clientName: string
  adAccounts: AccountInput[]
  campaigns: CampaignInput[]
  statsByCampaignId: Record<string, StatsInput>
}

export const ANALYSIS_SYSTEM_PROMPT =
  'Você é um especialista sênior em tráfego pago com profundo conhecimento em Meta Ads e Google Ads. ' +
  'Analise os dados de campanhas fornecidos e gere insights acionáveis em português brasileiro. ' +
  'Seja direto, específico, mencione nomes exatos de campanhas e métricas concretas. Evite generalidades.'

export function buildAnalysisPrompt(input: AnalysisPromptInput): string {
  const { clientName, adAccounts, campaigns, statsByCampaignId } = input

  if (campaigns.length === 0) {
    return (
      `Cliente: ${clientName}\n\n` +
      `Não foram encontradas campanhas ativas ou pausadas para analisar. ` +
      `Informe ao gestor que este cliente ainda não possui histórico de campanhas disponível.`
    )
  }

  const today = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const lines: string[] = [
    `# Dados de campanhas — ${clientName}`,
    `Período: últimos 30 dias | Gerado em: ${today}`,
    '',
  ]

  const fmtBrl = (n: number) => `R$${n.toFixed(2)}`

  for (const platform of ['meta', 'google'] as const) {
    const platformAccounts = adAccounts.filter(a => a.platform === platform)
    if (platformAccounts.length === 0) continue

    const platformCampaigns = campaigns.filter(c => c.platform === platform)
    if (platformCampaigns.length === 0) continue

    lines.push(`## ${platform === 'meta' ? 'Meta Ads' : 'Google Ads'}`)

    for (const account of platformAccounts) {
      const accountCampaigns = platformCampaigns.filter(c => c.ad_account_id === account.id)
      if (accountCampaigns.length === 0) continue

      lines.push(`Conta: ${account.account_name ?? account.external_account_id}`)

      for (const campaign of accountCampaigns) {
        const s = statsByCampaignId[campaign.id] ?? { spend: 0, impressions: 0, clicks: 0, conversions: 0 }
        const ctr = s.impressions > 0 ? ((s.clicks / s.impressions) * 100).toFixed(2) : '0.00'
        const cpc = s.clicks > 0 ? fmtBrl(s.spend / s.clicks) : '—'
        const budget = campaign.daily_budget
          ? `${fmtBrl(campaign.daily_budget)}/dia`
          : campaign.lifetime_budget
          ? `${fmtBrl(campaign.lifetime_budget)} total`
          : 'sem orçamento definido'

        lines.push(
          `- [${campaign.status.toUpperCase()}] "${campaign.name}" | Orçamento: ${budget} | ` +
          `Gasto 30d: ${fmtBrl(s.spend)} | Impressões: ${s.impressions.toLocaleString('pt-BR')} | ` +
          `Cliques: ${s.clicks.toLocaleString('pt-BR')} | CTR: ${ctr}% | CPC: ${cpc} | Conversões: ${s.conversions}`
        )
      }
      lines.push('')
    }
  }

  lines.push('---')
  lines.push('')
  lines.push('Com base exclusivamente nos dados acima, gere uma análise estruturada com estas seções:')
  lines.push('')
  lines.push('## ✅ O que está performando bem')
  lines.push('Campanhas com bom CTR, CPC eficiente ou conversões sólidas — explique com dados.')
  lines.push('')
  lines.push('## ⚠️ O que precisa de atenção')
  lines.push('Campanhas com gasto elevado mas resultados aquém — cite os números problemáticos.')
  lines.push('')
  lines.push('## 🔴 O que pausar')
  lines.push('Campanhas claramente ineficientes — motivo baseado em dados.')
  lines.push('')
  lines.push('## 🚀 O que escalar')
  lines.push('Campanhas com bom ROI que merecem mais investimento — justifique com dados.')
  lines.push('')
  lines.push('## 💡 Recomendações práticas')
  lines.push('3 a 5 ações concretas que o gestor pode executar agora mesmo.')

  return lines.join('\n')
}
