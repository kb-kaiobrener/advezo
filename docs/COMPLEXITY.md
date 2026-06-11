# Complexity Assessment — Advezo v1
**Versão:** 1.0  
**Data:** 2026-06-08

> **Dimensões avaliadas (escala 1–5):**
> 1. **Data** — modelagem, migrations, RLS, volume de dados
> 2. **Integration** — APIs externas, OAuth, sync jobs, webhooks
> 3. **Business Logic** — regras, workflows, state machines, cálculos
> 4. **UX/Frontend** — componentes, tempo real, responsividade, fluxos complexos
> 5. **Security** — autenticação, isolamento de tenant, criptografia de tokens
>
> **Classificação:**
> - SIMPLE → média ≤ 2.4
> - STANDARD → média 2.5–3.4
> - COMPLEX → média ≥ 3.5

---

## Epic 1 — Autenticação e Workspaces

| Dimensão | Score | Justificativa |
|---|---|---|
| Data | 3 | Tabelas `workspaces`, `workspace_members`, RLS em todas as tabelas downstream; esquema define o tenant model do sistema inteiro |
| Integration | 2 | Google OAuth via Supabase Auth (provider já suportado); invite por email via Resend |
| Business Logic | 3 | Redirecionamento por role, fluxo de convite, archive/restore sem delete, bloqueio de sessão em workspace arquivado |
| UX/Frontend | 2 | Telas de login padrão; formulários de gestão de workspace são CRUD simples |
| Security | **5** | **Ponto mais crítico do sistema.** RLS mal configurado aqui compromete isolamento de todos os tenants. Nenhuma outra feature pode ser segura sem isso estar certo. |
| **Média** | **3.0** | **STANDARD** (com criticidade de COMPLEX — erro aqui é sistêmico) |

**Riscos:**
- RLS com políticas incompletas pode deixar dados de workspaces expostos
- Lógica de `role` no JWT custom claims precisa de trigger no Supabase Auth — complexidade oculta
- Fluxo de convite com link temporário requer gestão de estado (token de convite, expiração)

**Padrão de referência:** Implementar e testar isolamento por workspace **antes** de qualquer outra feature. Escrever testes de segurança (tentar acessar workspace B como usuário do workspace A) como parte do Definition of Done deste épico.

---

## Epic 2 — Gestão de Clientes

| Dimensão | Score | Justificativa |
|---|---|---|
| Data | 2 | Tabelas `clients`, `ad_accounts` (sem dados de campanha ainda); schema simples |
| Integration | 1 | Apenas emails de convite via Resend; sem APIs externas |
| Business Logic | 2 | Archive/restore, email único por workspace, invite flow com primeiro acesso |
| UX/Frontend | 2 | Listagem, formulários de cadastro/edição, status badges; CRUD bem definido |
| Security | 3 | Client deve ver apenas os próprios dados; convite precisa criar usuário no Supabase Auth vinculado ao `client_id` |
| **Média** | **2.0** | **SIMPLE** |

**Riscos:**
- Vínculo entre `auth.users` (Supabase) e `clients` (tabela customizada) requer cuidado — um cliente convidado deve ter `auth_user_id` preenchido na tabela `clients`
- Um cliente não deve conseguir alterar o próprio `client_id` ou `workspace_id` via API

**Dependência upstream:** E1-S7 (RLS) deve estar completo e testado.

---

## Epic 3 — Integração com APIs de Ads

| Dimensão | Score | Justificativa |
|---|---|---|
| Data | 4 | Tokens criptografados por conta, tabelas de campanha/ad_set/ads/stats com dados de múltiplas fontes, histórico de erros, timestamps de sync |
| Integration | **5** | Meta Marketing API + Google Ads API simultaneamente. OAuth por cliente (cada conta tem token próprio). Rate limits, versioning (Meta Graph v20, Google Ads API v17), retry com backoff, renovação automática de tokens |
| Business Logic | 4 | Engine de sync: processar contas em batch, não quebrar na falha de uma conta, classificar tipos de erro, idempotência no upsert de campanhas |
| UX/Frontend | 2 | Botão de conexão OAuth, indicador de status da conta, mensagens de erro classificadas |
| Security | **5** | Tokens OAuth nunca expostos em respostas de API nem logs. Criptografia em repouso via Supabase Vault. Tokens usados apenas server-side |
| **Média** | **4.0** | **COMPLEX** |

**Riscos (alto):**
- **Meta API:** Review process para Business App pode demorar semanas. Iniciar aprovação na semana 1 em paralelo com desenvolvimento.
- **Google Ads API:** Requer Developer Token com acesso básico aprovado pelo Google. Sem aprovação, apenas contas de teste funcionam.
- **Token storage:** Vault do Supabase usa `pgsodium` — verificar se está habilitado no plano. Alternativa: criptografia na Edge Function antes de persistir.
- **Rate limits:** Meta = 200 calls/hora/usuário; Google = 1.000 calls/dia no Developer Token básico. Sync deve ser inteligente (só o que mudou).

**Padrão de referência:**
- Adapter pattern: `MetaAdsAdapter` e `GoogleAdsAdapter` implementam interface `AdPlatformAdapter`
- Interface common: `getAccountInfo()`, `getCampaigns()`, `getDailyStats(dateRange)`, `createCampaign()`, `uploadCreative()`
- Extensível para TikTok/Pinterest na v2 sem reescrever lógica de sync

---

## Epic 4 — Monitor de Verbas e Contas

| Dimensão | Score | Justificativa |
|---|---|---|
| Data | 2 | Lê de `campaign_stats` (já sincronizado por E3); tabelas novas: `alert_configs`, `alert_events` |
| Integration | 2 | Não há novas APIs externas; alertas via email (Resend já configurado em E1) |
| Business Logic | 4 | Cálculo de burn rate (gasto/dia média últimos 7d × dias restantes), projeção, classificação de contas pausadas/inativas, deduplicação de alertas por threshold por período |
| UX/Frontend | 4 | Dashboard com gráficos, color-coded indicators, filtros URL-persistidos, cards responsivos, atualização periódica sem reload |
| Security | 2 | Herda RLS do workspace; apenas filtragem por role no frontend |
| **Média** | **2.8** | **STANDARD** |

**Riscos:**
- Projeção de consumo é uma estimativa — deixar claro na UI que é baseada nos últimos 7 dias
- Alerta de "conta inativa por 2 dias" pode gerar falsos positivos em fins de semana; configurar threshold ajustável
- Dashboard com 30+ contas precisa de paginação ou virtualização para não degradar performance

---

## Epic 5 — Relatórios

| Dimensão | Score | Justificativa |
|---|---|---|
| Data | 3 | Tabelas `reports`, `report_versions`, `report_notes`; state machine de status (draft → pending_review → approved → published); snapshot dos dados no momento da geração |
| Integration | 3 | PDF gerado server-side com `@react-pdf/renderer`; email de notificação (Resend); cron para geração mensal automática |
| Business Logic | 4 | Fluxo de aprovação com estados, versioning, consolidação de dados Meta+Google, cálculo de comparativo período anterior, agendamento por cliente |
| UX/Frontend | 4 | Visualizador de relatório web com gráficos, painel de anotações do gestor, estado de aprovação, download PDF, lista com filtros |
| Security | 3 | Cliente vê apenas relatórios `status = 'published'` para o `client_id` dele; workspace-scoped |
| **Média** | **3.4** | **STANDARD** (quase COMPLEX pela combinação de PDF + approval workflow) |

**Riscos:**
- PDF com gráficos server-side é complexo — `@react-pdf/renderer` não suporta SVG nativo bem. Alternativa: `puppeteer` no Vercel (precisa de camada extra) ou capturar canvas como imagem antes de enviar ao renderer.
- Snapshot de dados: gerar no momento do relatório (não link para dados ao vivo) — garante que o relatório aprovado não mude depois.
- Relatório mensal automático: cron de 1º de cada mês pode sobrecarregar se houver 30 clientes; processar em background job com fila.

---

## Epic 6 — Análise de Campanhas com IA

| Dimensão | Score | Justificativa |
|---|---|---|
| Data | 2 | Tabelas `ai_analyses`, `ai_suggestion_actions`; dados de entrada são `campaigns` + `campaign_stats` já existentes |
| Integration | 4 | Anthropic API via Vercel AI SDK; engenharia de prompt por objetivo de campanha; structured output com Zod; custo por token precisa ser monitorado |
| Business Logic | 3 | Construção de contexto por campanha (objetivo + métricas + comparativo período anterior), categorização de sugestões (pausar/escalar/testar), cache de análise por hash dos dados |
| UX/Frontend | 3 | Cards de sugestão com ações (aplicar/descartar/em análise), histórico de análises, loading state para chamadas de IA |
| Security | 2 | Dados de campanha do cliente nunca enviados a terceiros sem estar escopado ao workspace — garantir que o prompt não vaze dados de outro tenant |
| **Média** | **2.8** | **STANDARD** |

**Riscos:**
- Custo de tokens: 30 clientes × 10 campanhas × análise = 300 chamadas. Implementar cache por hash dos dados (só regenerar quando houver nova sync).
- Qualidade das sugestões depende da riqueza dos dados — campanhas novas (<3 dias) têm dados insuficientes; filtrar e indicar na UI.
- Latência da chamada de IA (~2-5s) — usar streaming ou loading skeleton para UX adequada.

---

## Epic 7 — Criação de Estrutura de Campanhas

| Dimensão | Score | Justificativa |
|---|---|---|
| Data | 3 | Tabelas `campaign_drafts`, `creatives`, `campaign_draft_creatives`; state machine de publicação; histórico de campanhas por cliente |
| Integration | **5** | **Escrita** nas APIs Meta e Google (mais complexo que leitura). Upload de criativos para as plataformas via API. Idempotência obrigatória para evitar campanhas duplicadas. Cada plataforma tem estrutura diferente (Meta: Campanha→AdSet→Ad; Google: Campaign→AdGroup→Ad). |
| Business Logic | 4 | Builder de campanha com validação por plataforma, state machine de publicação (draft→publishing→published/failed), idempotência por external_id, mapeamento de campos Advezo→Meta/Google |
| UX/Frontend | **5** | Multi-step form (campanha → segmentação → criativos → revisão → publicar), upload com preview, status real-time da publicação, histórico com links externos |
| Security | 3 | Publicação usa tokens OAuth do cliente (server-side only); criativos no Storage com path escopado por workspace |
| **Média** | **4.0** | **COMPLEX** |

**Riscos (alto):**
- **Meta e Google têm estruturas de campanha muito diferentes** — o builder precisa de lógica de mapeamento separada por plataforma. Não tentar uma abstração prematura — manter dois fluxos distintos.
- **Upload de criativos para as plataformas** é um processo separado do upload para o Storage do Advezo. Criativo precisa ser enviado primeiro para a plataforma (que retorna um `creative_id`), depois vinculado ao anúncio.
- **Idempotência:** publicação deve verificar se já existe campanha com o mesmo `draft_id` na plataforma antes de criar nova. Salvar `external_id` após primeira publicação.
- **Segmentação:** parâmetros de targeting da Meta e Google são extensos e mudam com frequência. Para v1, limitar a: localização, idade, gênero, interesses (lista predefinida).

---

## Epic 8 — Painel do Cliente

| Dimensão | Score | Justificativa |
|---|---|---|
| Data | 1 | Lê apenas de `reports` com `status = 'published'`; sem tabelas novas |
| Integration | 1 | Sem novas integrações; notificação de email já implementada em E5 |
| Business Logic | 1 | Filtro por `client_id` e `status = published`; download de PDF já implementado em E5 |
| UX/Frontend | 4 | Layout visualmente distinto do painel do gestor; identidade visual do workspace (logo); design mobile-first; visualizador de relatório com gráficos; download PDF |
| Security | 3 | Role `client` não pode ver outros clientes; route group separado (`/client`) com middleware de verificação; cliente não acessa nenhuma outra rota |
| **Média** | **2.0** | **SIMPLE** (alto impacto de UX para o usuário final) |

**Riscos:**
- O cliente é o usuário menos técnico — qualidade de UX aqui impacta diretamente a percepção do serviço do gestor.
- Logo do workspace precisa de fallback se não configurada.

---

## Epic 9 — Mobile

| Dimensão | Score | Justificativa |
|---|---|---|
| Data | 1 | Sem dados novos |
| Integration | 1 | Apenas `capture="environment"` para câmera mobile |
| Business Logic | 1 | Navegação por bottom tab no mobile (lógica de routing condicional por viewport) |
| UX/Frontend | **5** | Todas as telas precisam funcionar em 375px. Dashboard com múltiplos cards, forms complexos, upload, relatórios — tudo em mobile. Bottom tab bar, touch targets 44×44px, sem overflow horizontal. |
| Security | 1 | Sem novos concerns |
| **Média** | **1.8** | **SIMPLE** (cross-cutting, alto esforço de UX) |

**Nota:** Apesar da classificação SIMPLE, este épico é transversal — afeta todos os outros. A prática correta é **design mobile-first desde o épico 1**, não corrigir no final. O Épico 9 representa o QA e polimento mobile, não a implementação responsiva inicial.

---

## Resumo Consolidado

| Épico | Data | Integration | Biz Logic | UX/FE | Security | Média | Classificação |
|---|---|---|---|---|---|---|---|
| E1 — Auth & Workspaces | 3 | 2 | 3 | 2 | 5 | **3.0** | STANDARD ⚠️ crítico |
| E2 — Gestão de Clientes | 2 | 1 | 2 | 2 | 3 | **2.0** | SIMPLE |
| E3 — Integração Ads APIs | 4 | 5 | 4 | 2 | 5 | **4.0** | COMPLEX 🔴 |
| E4 — Monitor de Verbas | 2 | 2 | 4 | 4 | 2 | **2.8** | STANDARD |
| E5 — Relatórios | 3 | 3 | 4 | 4 | 3 | **3.4** | STANDARD |
| E6 — Análise com IA | 2 | 4 | 3 | 3 | 2 | **2.8** | STANDARD |
| E7 — Criação de Campanhas | 3 | 5 | 4 | 5 | 3 | **4.0** | COMPLEX 🔴 |
| E8 — Painel do Cliente | 1 | 1 | 1 | 4 | 3 | **2.0** | SIMPLE |
| E9 — Mobile | 1 | 1 | 1 | 5 | 1 | **1.8** | SIMPLE (cross) |

**Total story points por classificação:**
- COMPLEX (E3 + E7): 61 pontos — requerem spikes técnicos antecipados
- STANDARD (E1 + E4 + E5 + E6): 91 pontos — execução normal com revisão
- SIMPLE (E2 + E8 + E9): 41 pontos — execução direta

**Ação recomendada antes de iniciar E3:**
Criar spike técnico de 2–3 dias para:
1. Conseguir acesso ao Meta Marketing API (Business App)
2. Conseguir acesso ao Google Ads API Developer Token
3. Validar fluxo OAuth completo com conta de teste
4. Validar criptografia de tokens no Vault do Supabase
