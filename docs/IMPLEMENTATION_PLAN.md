# Plano de Implementação — Advezo v1
**Versão:** 1.0  
**Data:** 2026-06-08  
**Total estimado:** 193 story points · 5 fases

> **Convenção de subtasks:**
> - [INFRA] — configuração de infraestrutura/ambiente
> - [DB] — migrations e políticas RLS
> - [API] — route handlers, server actions, cron jobs
> - [UI] — componentes e páginas frontend
> - [TEST] — testes de segurança e integração
> - [SPIKE] — investigação técnica com prazo fixo

---

## PRÉ-FASE 0 — Setup do Projeto
**Duração estimada:** 2–3 dias  
**Bloqueio:** Nada. Deve ser feito antes de qualquer épico.

| # | Task | Tipo | Prioridade |
|---|---|---|---|
| 0.1 | `npx create-next-app@latest advezo --typescript --tailwind --app` | [INFRA] | P0 |
| 0.2 | Configurar Supabase project (auth, storage, vault) | [INFRA] | P0 |
| 0.3 | Instalar shadcn/ui e configurar tema base | [INFRA] | P0 |
| 0.4 | Configurar `supabase/migrations/` e CI de migrations | [INFRA] | P0 |
| 0.5 | Configurar variáveis de ambiente no Vercel (staging + production) | [INFRA] | P0 |
| 0.6 | Configurar Resend e domínio de email | [INFRA] | P1 |
| 0.7 | Criar estrutura de diretórios base conforme ARCHITECTURE.md §9 | [INFRA] | P0 |
| 0.8 | Configurar ESLint, Prettier, TypeScript strict mode | [INFRA] | P1 |
| 0.9 | Criar arquivo `vercel.json` com configuração de cron jobs | [INFRA] | P1 |

**Entregável:** Projeto rodando localmente com Supabase conectado, deploy funcionando na Vercel.

---

## FASE 1 — Fundação
**Épicos:** E1 (26pts) + E2 (13pts) = **39 pontos**  
**Duração estimada:** 2–3 semanas  
**Pré-requisito:** Fase 0 completa

### Epic 1 — Autenticação e Workspaces

#### Sprint 1.1 — Base de Auth e Schema (P0)

| # | Story | Task | Tipo |
|---|---|---|---|
| 1.1.1 | E1-S7 | Migration: criar tabelas `workspaces`, `workspace_members`, `invitations` | [DB] |
| 1.1.2 | E1-S7 | Criar funções helper RLS: `is_super_admin()`, `get_user_workspace_id()`, `get_client_id()` | [DB] |
| 1.1.3 | E1-S7 | Políticas RLS para `workspaces` e `workspace_members` | [DB] |
| 1.1.4 | E1-S7 | Trigger Supabase Auth: popular `app_metadata` com `role` + `workspace_id` pós-login | [DB] |
| 1.1.5 | E1-S7 | Configurar `src/lib/supabase/server.ts` e `client.ts` com SSR helpers | [INFRA] |
| 1.1.6 | E1-S7 | **Testes de isolamento:** tentar acessar workspace B como usuário do workspace A via API direta — deve falhar | [TEST] |

> ⚠️ **GATE:** Não avançar para 1.2 sem os testes de isolamento passando.

#### Sprint 1.2 — Login e OAuth (P0)

| # | Story | Task | Tipo |
|---|---|---|---|
| 1.2.1 | E1-S1 | Tela de login: formulário email/senha com validação Zod | [UI] |
| 1.2.2 | E1-S1 | Server Action: `signInWithPassword` com tratamento de erro genérico | [API] |
| 1.2.3 | E1-S1 | Bloqueio após 5 tentativas (rate limiting no nível do Supabase Auth) | [API] |
| 1.2.4 | E1-S2 | Configurar Google OAuth no Supabase (provider + callback route) | [INFRA] |
| 1.2.5 | E1-S2 | Botão "Entrar com Google" + `app/auth/callback/route.ts` | [UI][API] |
| 1.2.6 | E1-S3 | `src/middleware.ts`: verificar session → extrair role → redirecionar | [API] |
| 1.2.7 | E1-S3 | Guards de rota: `/dashboard/*` → super_admin; `/workspace/*` → owner; `/client/*` → client | [API] |
| 1.2.8 | E1-S4 | Tela "Esqueci minha senha" + server action de reset | [UI][API] |
| 1.2.9 | E1-S4 | Template de email de reset via React Email + Resend | [API] |

#### Sprint 1.3 — Gestão de Workspaces (P0)

| # | Story | Task | Tipo |
|---|---|---|---|
| 1.3.1 | E1-S5 | Tela `/dashboard/workspaces`: listagem de todos os workspaces (Super Admin) | [UI] |
| 1.3.2 | E1-S5 | Dialog de criação de workspace: nome + email do Owner | [UI] |
| 1.3.3 | E1-S5 | Server Action: criar workspace + inserir em `workspace_members` + enviar convite | [API] |
| 1.3.4 | E1-S5 | Template de email de convite de Owner + link com token temporário | [API] |
| 1.3.5 | E1-S5 | Route Handler: aceitar convite → criar conta Auth + atualizar `workspace_members` | [API] |
| 1.3.6 | E1-S6 | Server Action: editar nome/Owner de workspace | [API] |
| 1.3.7 | E1-S6 | Server Action: arquivar/restaurar workspace (sem deletar dados) | [API] |
| 1.3.8 | E1-S6 | Verificar no middleware: usuário Owner de workspace arquivado é bloqueado | [API][TEST] |

**Entregável da Fase 1.1:** Login funcional, redirecionamento por role, workspaces com isolamento RLS testado.

---

### Epic 2 — Gestão de Clientes

#### Sprint 1.4 — Clientes e Contas (P0)

| # | Story | Task | Tipo |
|---|---|---|---|
| 1.4.1 | E2-S1 | Migration: tabela `clients` com RLS | [DB] |
| 1.4.2 | E2-S1 | Políticas RLS para `clients` (Super Admin, Owner, Client) | [DB] |
| 1.4.3 | E2-S1 | Página `/workspace/[id]/clients`: listagem de clientes | [UI] |
| 1.4.4 | E2-S1 | Dialog de cadastro de cliente: nome, email, plataformas | [UI] |
| 1.4.5 | E2-S1 | Server Action: criar cliente (valida email único por workspace) | [API] |
| 1.4.6 | E2-S2 | Server Action: editar cliente | [API] |
| 1.4.7 | E2-S2 | Server Action: arquivar/restaurar cliente | [API] |
| 1.4.8 | E2-S3 | Botão "Convidar cliente": envia email com link de primeiro acesso | [UI][API] |
| 1.4.9 | E2-S3 | Route Handler: aceitar convite de cliente → cria conta Auth + vincula `auth_user_id` na tabela `clients` | [API] |
| 1.4.10 | E2-S3 | Verificar que cliente convidado só acessa `/client/*` | [TEST] |
| 1.4.11 | E2-S4 | Migration: tabela `ad_accounts` com RLS | [DB] |
| 1.4.12 | E2-S4 | UI: listagem de contas vinculadas por cliente (status placeholder) | [UI] |

**Entregável da Fase 1:** Auth completo, workspaces isolados, clientes cadastráveis com login próprio. Nenhuma integração com ads ainda.

---

## FASE 2 — Dados
**Épicos:** E3 (32pts) + E4 (21pts) = **53 pontos**  
**Duração estimada:** 3–4 semanas  
**Pré-requisito:** Fase 1 completa + Spike técnico de APIs de Ads aprovado

### ⚡ SPIKE OBRIGATÓRIO (antes de iniciar E3)
**Duração:** 2–3 dias  
**Responsável:** Dev + Gestor do produto

| # | Task | Critério de Saída |
|---|---|---|
| S.1 | Criar Meta Business App e solicitar permissões de Marketing API | App ID + App Secret em mãos |
| S.2 | Testar fluxo OAuth completo Meta com conta de teste: obter access_token + refresh_token | Token funcional retornado |
| S.3 | Criar projeto Google Cloud, habilitar Google Ads API, solicitar Developer Token | Developer Token aprovado (ou token de teste funcional) |
| S.4 | Testar fluxo OAuth Google Ads com conta de teste | Token com escopo de Ads funcional |
| S.5 | Validar `pgsodium`/Vault no Supabase: criar secret, recuperar, descriptografar | Ciclo completo de encrypt/decrypt funcionando |
| S.6 | Documentar rate limits atuais das duas APIs | Definição de batch size para o sync engine |

> ⚠️ Se Developer Token do Google não for aprovado antes do desenvolvimento, usar mock adapter para Google e avançar com Meta real.

### Epic 3 — Integração com APIs de Ads

#### Sprint 2.1 — Infraestrutura de Tokens e Adapters (P0)

| # | Story | Task | Tipo |
|---|---|---|---|
| 2.1.1 | E3-S1/S2 | Migration: tabela `ad_account_tokens` (referências ao Vault) | [DB] |
| 2.1.2 | E3-S1/S2 | `src/lib/ads/token-manager.ts`: encrypt/decrypt via Vault (server-only) | [API] |
| 2.1.3 | E3-S1/S2 | `src/lib/ads/types.ts`: definir interface `AdPlatformAdapter` | [API] |
| 2.1.4 | E3-S1 | `src/lib/ads/meta-adapter.ts`: implementar `getAccountInfo`, `getCampaigns`, `getDailyStats` | [API] |
| 2.1.5 | E3-S2 | `src/lib/ads/google-adapter.ts`: implementar mesmos métodos | [API] |
| 2.1.6 | E3-S1/S2 | Route Handler: `GET /api/oauth/meta/init` → redirect para Meta OAuth | [API] |
| 2.1.7 | E3-S1 | Route Handler: `GET /api/oauth/meta/callback` → recebe code, troca por tokens, criptografa, persiste | [API] |
| 2.1.8 | E3-S2 | Route Handler: `GET /api/oauth/google/init` + `callback` | [API] |
| 2.1.9 | E3-S1/S2 | UI: botão "Conectar Meta Ads" e "Conectar Google Ads" na tela de cliente | [UI] |
| 2.1.10 | E3-S1/S2 | Indicador de status de conexão (ativa/expirada/erro) na listagem de contas | [UI] |

#### Sprint 2.2 — Sync Engine (P0)

| # | Story | Task | Tipo |
|---|---|---|---|
| 2.2.1 | E3-S3 | Migrations: tabelas `campaigns`, `campaign_stats`, `sync_errors` com RLS | [DB] |
| 2.2.2 | E3-S3 | `src/lib/sync/sync-engine.ts`: função `syncAllWorkspaces` com batch de 5 | [API] |
| 2.2.3 | E3-S3 | Lógica de upsert: `campaigns` e `campaign_stats` por `external_id` (idempotente) | [API] |
| 2.2.4 | E3-S3 | Route Handler: `POST /api/cron/sync-campaigns` (autenticado por CRON_SECRET) | [API] |
| 2.2.5 | E3-S3 | Vercel cron: configurar `{"schedule": "0 * * * *"}` no `vercel.json` | [INFRA] |
| 2.2.6 | E3-S3 | Atualizar `last_synced_at` na tabela `ad_accounts` após sync bem-sucedido | [API] |
| 2.2.7 | E3-S4 | `classifyError(error)`: mapear erros das APIs para tipos internos | [API] |
| 2.2.8 | E3-S4 | Persistir erros em `sync_errors` + atualizar `last_error` e `last_error_type` em `ad_accounts` | [API] |
| 2.2.9 | E3-S4 | UI: mensagens de erro classificadas com ação sugerida (ex.: "Token expirado — Reconectar conta") | [UI] |
| 2.2.10 | E3-S3/S4 | Implementar refresh automático de token antes do sync se `token_expires_at < now + 1h` | [API] |

**Entregável E3:** Contas conectadas, campanhas e stats sincronizadas a cada hora, erros visíveis na UI.

---

### Epic 4 — Monitor de Verbas e Contas

#### Sprint 2.3 — Dashboard de Monitor (P0)

| # | Story | Task | Tipo |
|---|---|---|---|
| 2.3.1 | E4-S1 | Migrations: tabelas `alert_configs`, `alert_events` com RLS | [DB] |
| 2.3.2 | E4-S1 | Server Component: buscar dados consolidados de `campaign_stats` por workspace | [API] |
| 2.3.3 | E4-S1 | Calcular: gasto do período (SUM spend), orçamento total, saldo restante | [API] |
| 2.3.4 | E4-S1 | Calcular projeção: `(avg_daily_spend_last_7d) × remaining_days_in_period` | [API] |
| 2.3.5 | E4-S1 | UI: cards por conta com gasto/saldo/projeção + color-coding (verde/amarelo/vermelho) | [UI] |
| 2.3.6 | E4-S1 | Exibir `last_synced_at` no topo do dashboard | [UI] |
| 2.3.7 | E4-S2 | Lógica: marcar como "inativa" conta sem `spend > 0` nos últimos 2 dias | [API] |
| 2.3.8 | E4-S2 | Badge de status: Ativa / Pausada / Inativa / Erro | [UI] |
| 2.3.9 | E4-S2 | Filtro rápido: "Mostrar apenas problemáticas" | [UI] |

#### Sprint 2.4 — Alertas e Filtros (P1)

| # | Story | Task | Tipo |
|---|---|---|---|
| 2.4.1 | E4-S3 | UI: Sheet de configuração de alerta por conta (threshold + ativar/desativar) | [UI] |
| 2.4.2 | E4-S3 | Server Action: salvar configuração de alerta | [API] |
| 2.4.3 | E4-S3 | Route Handler: `POST /api/cron/check-alerts` (cron horário) | [API] |
| 2.4.4 | E4-S3 | Lógica de alerta: comparar `current_spend / budget` com thresholds; deduplicar por período | [API] |
| 2.4.5 | E4-S3 | Notificação in-app: inserir em tabela `notifications` + indicador no header | [API][UI] |
| 2.4.6 | E4-S3 | Email de alerta via Resend + template React Email | [API] |
| 2.4.7 | E4-S4 | Filtros: workspace (Super Admin), cliente, plataforma, período | [UI] |
| 2.4.8 | E4-S4 | Persistir filtros ativos na URL (searchParams) | [UI] |

**Entregável E4:** Dashboard operacional com gastos, projeções, alertas funcionando.

---

## FASE 3 — Valor Imediato
**Épicos:** E5 (26pts) + E8 (12pts) = **38 pontos**  
**Duração estimada:** 2–3 semanas  
**Pré-requisito:** Fase 2 completa (dados de campanhas disponíveis)

### Epic 5 — Relatórios

#### Sprint 3.1 — Geração e Aprovação (P0)

| # | Story | Task | Tipo |
|---|---|---|---|
| 3.1.1 | E5-S1 | Migrations: `reports`, `report_versions`, `report_notes` com RLS | [DB] |
| 3.1.2 | E5-S1 | Server Action: `generateReport(clientId, periodStart, periodEnd, platforms)` | [API] |
| 3.1.3 | E5-S1 | Consolidar métricas: SUM/AVG por plataforma, comparativo período anterior | [API] |
| 3.1.4 | E5-S1 | Snapshot dos dados no campo `data_snapshot` (JSONB) no momento da geração | [API] |
| 3.1.5 | E5-S1 | UI: formulário de geração de relatório (cliente + período + plataformas) | [UI] |
| 3.1.6 | E5-S2 | Página de revisão de relatório (gestor): visualizador + painel de notas | [UI] |
| 3.1.7 | E5-S2 | Server Action: adicionar nota ao relatório | [API] |
| 3.1.8 | E5-S2 | Server Action: `approveReport(reportId)` → status = 'published' + notifica cliente | [API] |
| 3.1.9 | E5-S2 | Server Action: `rejectReport(reportId)` → status = 'draft' (permite regenerar) | [API] |
| 3.1.10 | E5-S2 | Preservar versão anterior em `report_versions` ao regenerar | [API] |

#### Sprint 3.2 — PDF e Automação (P1)

| # | Story | Task | Tipo |
|---|---|---|---|
| 3.2.1 | E5-S4 | Instalar `@react-pdf/renderer` e criar `ReportDocument` component | [UI] |
| 3.2.2 | E5-S4 | Route Handler: `GET /api/reports/[id]/pdf` → gera PDF server-side | [API] |
| 3.2.3 | E5-S4 | Salvar PDF gerado no Supabase Storage (cache; não regenerar se não mudou) | [API] |
| 3.2.4 | E5-S4 | Botão de download PDF na UI do gestor e do cliente | [UI] |
| 3.2.5 | E5-S4 | Incluir logo do workspace no PDF (buscar de `workspaces.logo_url`) | [UI] |
| 3.2.6 | E5-S3 | Email de notificação ao cliente quando relatório aprovado (Resend) | [API] |
| 3.2.7 | E5-S5 | Route Handler: `POST /api/cron/generate-monthly-reports` | [API] |
| 3.2.8 | E5-S5 | Lógica: buscar clientes com `monthly_report_enabled = true`; gerar relatório do mês anterior | [API] |
| 3.2.9 | E5-S5 | Email de notificação ao gestor quando relatório automático gerado | [API] |
| 3.2.10 | E5-S5 | UI: toggle de "Relatório mensal automático" por cliente | [UI] |

**Entregável E5:** Relatórios geráveis, aprovação funcional, PDF exportável, automação mensal ativa.

---

### Epic 8 — Painel do Cliente

#### Sprint 3.3 — Interface do Cliente (P0)

| # | Story | Task | Tipo |
|---|---|---|---|
| 3.3.1 | E8-S1 | Layout `/client/` com identidade visual do workspace (logo + nome) | [UI] |
| 3.3.2 | E8-S1 | Server Component: buscar relatórios `status = 'published'` para `get_client_id()` | [API] |
| 3.3.3 | E8-S1 | Listagem de relatórios: data, período, status de leitura, botão download | [UI] |
| 3.3.4 | E8-S1 | Verificar no middleware: rota `/client/*` bloqueia qualquer usuário sem role = 'client' | [TEST] |
| 3.3.5 | E8-S2 | Página de visualização do relatório: métricas principais em destaque | [UI] |
| 3.3.6 | E8-S2 | Gráficos de evolução: gasto, cliques, impressões (Recharts) | [UI] |
| 3.3.7 | E8-S2 | Exibir notas/comentários do gestor como contexto | [UI] |
| 3.3.8 | E8-S2 | Layout responsivo — mobile-first | [UI] |
| 3.3.9 | E8-S3 | Link de download do PDF (reusa endpoint de E5) | [UI] |
| 3.3.10 | E8-S1 | Fallback de logo: iniciais do workspace se `logo_url` for null | [UI] |

**Entregável E8:** Painel do cliente funcional e visualmente distinto. Cliente acessa apenas os próprios relatórios.

---

## FASE 4 — Inteligência
**Épicos:** E6 (18pts) + E7 (29pts) = **47 pontos**  
**Duração estimada:** 3–4 semanas  
**Pré-requisito:** Fase 2 (dados sincronizados disponíveis)

### Epic 6 — Análise de Campanhas com IA

#### Sprint 4.1 — Engine de IA (P1)

| # | Story | Task | Tipo |
|---|---|---|---|
| 4.1.1 | E6-S1 | Migrations: `ai_analyses`, `ai_suggestion_actions` com RLS | [DB] |
| 4.1.2 | E6-S1 | Instalar `ai` (Vercel AI SDK) e configurar provider Anthropic | [INFRA] |
| 4.1.3 | E6-S1 | `src/lib/ai/campaign-analyzer.ts`: função `analyzeCampaign` com structured output | [API] |
| 4.1.4 | E6-S1 | `buildPrompt(campaign, stats)`: prompt contextualizado por objetivo de campanha | [API] |
| 4.1.5 | E6-S1 | Cache por `data_hash`: não regenerar se dados não mudaram desde última análise | [API] |
| 4.1.6 | E6-S1 | Server Action: `requestAnalysis(campaignId)` → gera ou retorna análise cacheada | [API] |
| 4.1.7 | E6-S1 | UI: botão "Analisar" por campanha + loading skeleton durante chamada de IA | [UI] |
| 4.1.8 | E6-S1 | UI: exibir resumo de performance + tendência (seta up/stable/down) | [UI] |

#### Sprint 4.2 — Sugestões e Análise por Conta (P1)

| # | Story | Task | Tipo |
|---|---|---|---|
| 4.2.1 | E6-S2 | UI: cards de sugestão categorizados (Pausar/Escalar/Testar/Revisar) | [UI] |
| 4.2.2 | E6-S2 | Cada card exibe justificativa baseada em dados | [UI] |
| 4.2.3 | E6-S2 | Server Action: `recordSuggestionAction(analysisId, index, action)` | [API] |
| 4.2.4 | E6-S2 | UI: marcar sugestão como Aplicada/Descartada/Em análise | [UI] |
| 4.2.5 | E6-S2 | Histórico de ações por campanha (quem fez o quê e quando) | [UI] |
| 4.2.6 | E6-S3 | Visão por conta: campanhas com melhor e pior performance | [UI][API] |
| 4.2.7 | E6-S3 | IA identifica campanhas com potencial de escala vs. problemáticas | [API] |
| 4.2.8 | E6-S3 | Filtro: Meta / Google / ambas na visão por conta | [UI] |

**Entregável E6:** IA funcional por campanha e por conta, histórico de ações persistido.

---

### Epic 7 — Criação de Estrutura de Campanhas

#### Sprint 4.3 — Builder e Upload de Criativos (P1)

| # | Story | Task | Tipo |
|---|---|---|---|
| 4.3.1 | E7-S1 | Migrations: `campaign_drafts`, `creatives`, `campaign_draft_creatives` com RLS | [DB] |
| 4.3.2 | E7-S1 | Configurar bucket `creatives` no Supabase Storage com RLS por workspace | [INFRA] |
| 4.3.3 | E7-S1 | UI: multi-step form — Step 1: plataforma + conta do cliente | [UI] |
| 4.3.4 | E7-S1 | UI: Step 2 (Meta): nome, objetivo, orçamento, data início/fim | [UI] |
| 4.3.5 | E7-S1 | UI: Step 2 (Google): campos específicos do Google Ads | [UI] |
| 4.3.6 | E7-S1 | UI: Step 3: segmentação básica (localização, idade, gênero, interesses) | [UI] |
| 4.3.7 | E7-S1 | Server Action: salvar/atualizar rascunho de campanha | [API] |
| 4.3.8 | E7-S2 | UI: Step 4: upload de criativos (imagens/vídeos com preview) | [UI] |
| 4.3.9 | E7-S2 | Server Action: upload para Supabase Storage + inserir em `creatives` | [API] |
| 4.3.10 | E7-S2 | UI: biblioteca de criativos reutilizáveis por cliente | [UI] |
| 4.3.11 | E7-S2 | Validar tipos MIME e tamanhos máximos (Meta: imagem 30MB; vídeo 4GB) | [API] |

#### Sprint 4.4 — Publicação via API (P1)

| # | Story | Task | Tipo |
|---|---|---|---|
| 4.4.1 | E7-S3 | Implementar `createCampaign()` no `MetaAdsAdapter`: Campanha → AdSet → Ad | [API] |
| 4.4.2 | E7-S3 | Implementar `createCampaign()` no `GoogleAdsAdapter`: Campaign → AdGroup → Ad | [API] |
| 4.4.3 | E7-S3 | Implementar `uploadCreative()` nos dois adapters (enviar criativo para a plataforma antes de criar o anúncio) | [API] |
| 4.4.4 | E7-S3 | Route Handler: `POST /api/campaigns/[draftId]/publish` com state machine | [API] |
| 4.4.5 | E7-S3 | Idempotência: verificar `external_id` antes de criar; não duplicar | [API] |
| 4.4.6 | E7-S3 | Atualizar status do draft: `publishing → published` (salvar external_id) ou `failed` (salvar erro) | [API] |
| 4.4.7 | E7-S3 | UI: Step 5 (revisão): mostrar configuração completa antes de publicar | [UI] |
| 4.4.8 | E7-S3 | UI: polling de status após publicar (atualiza card de status em tempo real) | [UI] |
| 4.4.9 | E7-S3 | UI: mensagem de erro clara com causa e ação sugerida em caso de falha | [UI] |
| 4.4.10 | E7-S4 | Página de histórico de campanhas por cliente com filtros | [UI] |
| 4.4.11 | E7-S4 | Links externos para Meta Ads Manager e Google Ads após publicação | [UI] |

**Entregável E7:** Campaign builder funcional, criativos uploadáveis, publicação via API operacional com histórico.

---

## FASE 5 — Polimento Mobile
**Épico:** E9 (16pts)  
**Duração estimada:** 1–2 semanas  
**Pré-requisito:** Fases 1–4 completas (pode ser feito em paralelo com final da Fase 4)

### Epic 9 — Mobile QA

#### Sprint 5.1 — Responsividade Global (P1)

| # | Story | Task | Tipo |
|---|---|---|---|
| 5.1.1 | E9-S1 | Audit completo de overflow horizontal em todas as páginas no viewport 375px | [TEST] |
| 5.1.2 | E9-S1 | Verificar touch targets (min 44×44px) em todos os botões e links | [TEST][UI] |
| 5.1.3 | E9-S1 | Testar: Chrome mobile, Safari iOS, Samsung Browser | [TEST] |
| 5.1.4 | E9-S1 | Corrigir quebras de layout identificadas no audit | [UI] |

#### Sprint 5.2 — UX Mobile do Dashboard (P1)

| # | Story | Task | Tipo |
|---|---|---|---|
| 5.2.1 | E9-S2 | Implementar bottom tab bar no mobile (ao invés de sidebar) | [UI] |
| 5.2.2 | E9-S2 | Cards do dashboard empilhados verticalmente em mobile | [UI] |
| 5.2.3 | E9-S2 | Banner de alertas críticos no topo em mobile | [UI] |
| 5.2.4 | E9-S2 | Verificar legibilidade de gráficos (Recharts) em 375px | [UI] |

#### Sprint 5.3 — Upload Mobile (P1)

| # | Story | Task | Tipo |
|---|---|---|---|
| 5.3.1 | E9-S3 | Input de criativo com `accept="image/*,video/*" capture="environment"` no iOS/Android | [UI] |
| 5.3.2 | E9-S3 | Barra de progresso durante upload no mobile | [UI] |
| 5.3.3 | E9-S3 | Preview de criativo após seleção (antes de confirmar upload) | [UI] |
| 5.3.4 | E9-S3 | Testar upload via câmera e galeria em iOS (Safari) e Android (Chrome) | [TEST] |

**Entregável E9:** Todas as telas funcionais em mobile. Dashboard, relatórios, upload e painel do cliente otimizados.

---

## Mapa de Dependências

```
PRÉ-FASE 0 (Setup)
        ↓
┌──────────────────┐
│  FASE 1 (E1+E2)  │  ← RLS é o gate mais crítico
│  Auth + Clientes │
└────────┬─────────┘
         │
         ├──────────────────────────────────┐
         ▼                                  │
┌──────────────────┐                        │
│  SPIKE APIs Ads  │  ← Iniciar na Fase 1  │
└────────┬─────────┘                        │
         ↓                                  │
┌──────────────────┐                        │
│  FASE 2 (E3+E4)  │                        │
│  Integr. + Monitor│                       │
└────────┬─────────┘                        │
         ↓                                  ▼
┌──────────────────┐              ┌──────────────────┐
│  FASE 3 (E5+E8)  │              │  E8 pode iniciar │
│  Relatórios +    │◄─────────────│  quando E5-S2    │
│  Painel Cliente  │              │  estiver pronto  │
└────────┬─────────┘              └──────────────────┘
         ↓
┌──────────────────┐
│  FASE 4 (E6+E7)  │
│  IA + Publicação │
└────────┬─────────┘
         ↓
┌──────────────────┐
│  FASE 5 (E9)     │  ← Pode rodar em paralelo com final da Fase 4
│  Mobile QA       │
└──────────────────┘
```

---

## Registro de Riscos

| # | Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|---|
| R1 | Meta Business App negado ou demorado | Média | Alto | Iniciar processo na Semana 1; usar app de teste enquanto aguarda |
| R2 | Google Ads Developer Token básico (não padrão) | Alta | Médio | Usar mock adapter para Google; avançar com Meta; solicitar upgrade |
| R3 | RLS com política incompleta expõe dados | Baixa | Crítico | Testes de isolamento obrigatórios antes de qualquer feature de dados |
| R4 | PDF com gráficos complexo (@react-pdf) | Média | Médio | Spike de 1 dia antes de E5-S4; fallback: PNG dos gráficos como imagem |
| R5 | Custo de tokens IA fora do orçamento | Baixa | Médio | Cache obrigatório por hash; monitorar consumo com AI Gateway |
| R6 | Vault pgsodium não disponível no plano Supabase escolhido | Baixa | Alto | Verificar no Spike 0; fallback: criptografia na Edge Function |
| R7 | Meta/Google mudam estrutura de API durante desenvolvimento | Baixa | Médio | Adapter pattern isola mudança; versão de API fixada no adapter |
| R8 | Geração de 30+ relatórios mensais simultâneos estourar timeout do cron | Média | Médio | Processar em batches de 5 com `Promise.allSettled`; usar Vercel Queues se necessário |

---

## Definition of Done (Geral)

Uma story está **Done** quando:
1. Código revisado e sem `any` TypeScript não justificado
2. Server Actions/Route Handlers validam `workspace_id` do JWT antes de qualquer query
3. Testes de isolamento passando para qualquer nova tabela com RLS
4. Funcionalidade verificada em Chrome desktop + Chrome mobile (375px)
5. Sem erros no build (`next build` limpo)
6. Variáveis de ambiente documentadas em `.env.example`
