# Arquitetura Full-Stack — Advezo v1
**Versão:** 1.0  
**Data:** 2026-06-08  
**Stack:** Next.js 15 · Supabase · Vercel

---

## 1. Visão Geral do Sistema

```
┌─────────────────────────────────────────────────────────────────┐
│                          BROWSER                                 │
│  Next.js 15 App Router (Server Components + Client Components)  │
│  Route groups: (admin) | (workspace) | (client)                 │
└────────────────────────┬────────────────────────────────────────┘
                         │ HTTPS
┌────────────────────────▼────────────────────────────────────────┐
│                  VERCEL (Runtime + Edge)                         │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ Middleware (auth guard + role routing)                   │   │
│  ├──────────────────────────────────────────────────────────┤   │
│  │ Server Components (data fetching via Supabase SSR)       │   │
│  ├──────────────────────────────────────────────────────────┤   │
│  │ Route Handlers (API: /api/*)                             │   │
│  │  ├── Auth callbacks                                      │   │
│  │  ├── OAuth flows (Meta, Google)                          │   │
│  │  ├── Report generation + PDF                             │   │
│  │  └── Campaign publish                                    │   │
│  ├──────────────────────────────────────────────────────────┤   │
│  │ Vercel Cron Jobs (/api/cron/*)                           │   │
│  │  ├── sync-campaigns (hourly)                             │   │
│  │  ├── check-alerts (hourly)                               │   │
│  │  └── generate-monthly-reports (1st of month)            │   │
│  └──────────────────────────────────────────────────────────┘   │
└────────────────────────┬────────────────────────────────────────┘
                         │
         ┌───────────────┼───────────────────┐
         ▼               ▼                   ▼
┌─────────────┐  ┌──────────────┐  ┌──────────────────┐
│  Supabase   │  │ External APIs│  │  Anthropic API   │
│  ├─ Auth    │  │ ├─ Meta Ads  │  │  (claude-sonnet) │
│  ├─ Postgres│  │ └─ Google Ads│  └──────────────────┘
│  ├─ RLS     │  └──────────────┘
│  ├─ Storage │          ▲
│  └─ Vault   │          │ (tokens server-side only)
└─────────────┘
```

---

## 2. Stack de Tecnologias — Decisões e Justificativas

### Frontend

| Tecnologia | Decisão | Motivo |
|---|---|---|
| Next.js 15 App Router | ✅ Adotar | Server Components por padrão → menos JS no cliente, melhor performance inicial |
| Server Actions | ✅ Adotar para mutações | Elimina camada de API desnecessária para CRUD simples; type-safe end-to-end |
| TanStack Query v5 | ✅ Adotar para dados client-side | Cache, refetch automático, stale-while-revalidate para o dashboard |
| Zustand | ✅ Adotar para UI state | Filtros ativos, workspace selecionado (Super Admin), estado de modais |
| Tailwind CSS | ✅ Adotar | Velocidade de desenvolvimento, mobile-first nativo |
| shadcn/ui | ✅ Adotar | Componentes acessíveis prontos (Dialog, Sheet, Tabs, Form); copy-paste, sem vendor lock-in |
| Recharts | ✅ Adotar para gráficos | Flexível, responsivo, leve; suficiente para relatórios |
| React Hook Form + Zod | ✅ Adotar | Validação type-safe; Zod schemas reutilizados no servidor |
| React Email + Resend | ✅ Adotar | Templates de email como componentes React; Resend = provider moderno, simples |

### Backend / Dados

| Tecnologia | Decisão | Motivo |
|---|---|---|
| Supabase Auth | ✅ Adotar | Google OAuth + email/senha out of the box; JWT com custom claims |
| PostgreSQL + RLS | ✅ Adotar | RLS é o mecanismo de isolamento multi-tenant; nativo no Supabase |
| Supabase Vault (pgsodium) | ✅ Adotar | Criptografia de tokens OAuth no nível do banco; sem exposição em logs |
| Supabase Storage | ✅ Adotar | Storage com RLS integrado; paths por workspace/cliente |
| Vercel Cron | ✅ Adotar | Nativo na plataforma; suficiente para jobs de sync e alertas |
| `@react-pdf/renderer` | ✅ Adotar (server-side) | Geração de PDF como componente React; sem headless browser |
| Anthropic via AI SDK | ✅ Adotar | `vercel/ai` + Vercel AI Gateway; structured output com Zod |

---

## 3. Arquitetura de Autenticação e Autorização

### Fluxo de Login

```
1. Usuário acessa /login
2. Submete credenciais → Supabase Auth
3. Supabase retorna JWT com custom claims:
   { role: 'super_admin' | 'owner' | 'client', workspace_id: uuid | null }
4. Middleware Next.js verifica JWT + extrai role
5. Redirecionamento automático:
   - super_admin  → /dashboard
   - owner        → /workspace/[workspace_id]
   - client       → /client/reports
```

### Custom Claims no JWT

O Supabase não injeta dados da tabela customizada no JWT por padrão. Solução:

```sql
-- Trigger em auth.users que popula app_metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  -- Busca role e workspace_id na tabela workspace_members
  -- Atualiza auth.users.raw_app_meta_data com { role, workspace_id }
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

Alternativa mais simples: verificar role via query na primeira renderização e persistir em cookie httpOnly de curta duração.

### Middleware de Roteamento

```
src/middleware.ts
├── Verifica session (Supabase SSR)
├── Extrai role do JWT (app_metadata)
├── Guards por prefixo de rota:
│   ├── /dashboard/* → requer role = super_admin
│   ├── /workspace/* → requer role = owner | super_admin
│   └── /client/*   → requer role = client
└── Redireciona para /login se não autenticado
```

### Grupos de Rotas (App Router)

```
src/app/
├── (auth)/
│   ├── login/
│   └── auth/callback/       ← OAuth callback do Supabase
│
├── (admin)/                 ← Super Admin only
│   └── dashboard/
│       ├── page.tsx
│       ├── workspaces/
│       └── clients/
│
├── (workspace)/             ← Owner (+ Super Admin via param)
│   └── workspace/[id]/
│       ├── page.tsx         ← Monitor de verbas
│       ├── clients/
│       ├── reports/
│       ├── ai/
│       └── campaigns/
│
└── (client)/                ← Client only
    └── client/
        └── reports/
```

---

## 4. Schema do Banco de Dados

### 4.1 Tabelas Core (Fase 1)

```sql
-- Workspaces
CREATE TABLE workspaces (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  owner_id    uuid REFERENCES auth.users(id),
  logo_url    text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);

-- Membros (associa auth.users a workspaces com role)
CREATE TABLE workspace_members (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role         text NOT NULL CHECK (role IN ('super_admin', 'owner', 'client')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, user_id)
);

-- Clientes
CREATE TABLE clients (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name         text NOT NULL,
  email        text NOT NULL,
  status       text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  auth_user_id uuid REFERENCES auth.users(id),  -- preenchido quando cliente tem login
  platforms    text[] DEFAULT '{}',             -- ['meta', 'google']
  created_at   timestamptz NOT NULL DEFAULT now(),
  archived_at  timestamptz,
  UNIQUE (workspace_id, email)
);

-- Convites pendentes
CREATE TABLE invitations (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  email        text NOT NULL,
  role         text NOT NULL,
  token        text NOT NULL UNIQUE,
  expires_at   timestamptz NOT NULL,
  accepted_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
```

### 4.2 Tabelas de Integração de Ads (Fase 2)

```sql
-- Contas de ads vinculadas a clientes
CREATE TABLE ad_accounts (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id           uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  workspace_id        uuid NOT NULL REFERENCES workspaces(id),
  platform            text NOT NULL CHECK (platform IN ('meta', 'google')),
  external_account_id text NOT NULL,
  account_name        text,
  currency            text,
  status              text NOT NULL DEFAULT 'active',  -- ativo/expirado/erro/pausado
  last_error          text,
  last_error_type     text,  -- 'token_expired'|'rate_limit'|'permission_denied'|'suspended'
  last_synced_at      timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (platform, external_account_id, workspace_id)
);

-- Tokens criptografados via Supabase Vault
CREATE TABLE ad_account_tokens (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad_account_id     uuid NOT NULL REFERENCES ad_accounts(id) ON DELETE CASCADE UNIQUE,
  -- Tokens armazenados como vault secrets (referência, não valor)
  access_token_id   uuid NOT NULL,   -- ID do secret no pgsodium vault
  refresh_token_id  uuid,
  token_expires_at  timestamptz,
  scopes            text[],
  updated_at        timestamptz NOT NULL DEFAULT now()
);

-- Campanhas sincronizadas
CREATE TABLE campaigns (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad_account_id uuid NOT NULL REFERENCES ad_accounts(id) ON DELETE CASCADE,
  workspace_id  uuid NOT NULL REFERENCES workspaces(id),
  external_id   text NOT NULL,
  name          text NOT NULL,
  status        text NOT NULL,  -- active|paused|deleted|archived
  objective     text,           -- CONVERSIONS|LEAD_GENERATION|TRAFFIC|AWARENESS
  daily_budget  numeric,
  lifetime_budget numeric,
  start_date    date,
  end_date      date,
  platform      text NOT NULL CHECK (platform IN ('meta', 'google')),
  synced_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ad_account_id, external_id)
);

-- Estatísticas diárias por campanha
CREATE TABLE campaign_stats (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id  uuid NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  date         date NOT NULL,
  spend        numeric NOT NULL DEFAULT 0,
  impressions  integer NOT NULL DEFAULT 0,
  clicks       integer NOT NULL DEFAULT 0,
  conversions  integer NOT NULL DEFAULT 0,
  reach        integer NOT NULL DEFAULT 0,
  ctr          numeric,  -- calculado
  cpc          numeric,  -- calculado
  cpm          numeric,  -- calculado
  synced_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, date)
);

-- Histórico de erros de sincronização
CREATE TABLE sync_errors (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad_account_id uuid NOT NULL REFERENCES ad_accounts(id) ON DELETE CASCADE,
  error_type    text NOT NULL,
  error_message text,
  occurred_at   timestamptz NOT NULL DEFAULT now()
);
```

### 4.3 Tabelas de Monitor e Alertas (Fase 2)

```sql
-- Configurações de alerta por conta
CREATE TABLE alert_configs (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad_account_id uuid NOT NULL REFERENCES ad_accounts(id) ON DELETE CASCADE,
  workspace_id  uuid NOT NULL REFERENCES workspaces(id),
  threshold_pct integer NOT NULL CHECK (threshold_pct BETWEEN 1 AND 100),
  is_active     boolean NOT NULL DEFAULT true,
  silenced_until timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Eventos de alerta disparados
CREATE TABLE alert_events (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad_account_id     uuid NOT NULL REFERENCES ad_accounts(id),
  alert_config_id   uuid NOT NULL REFERENCES alert_configs(id),
  workspace_id      uuid NOT NULL REFERENCES workspaces(id),
  triggered_at      timestamptz NOT NULL DEFAULT now(),
  threshold_pct     integer NOT NULL,
  spend_at_trigger  numeric NOT NULL,
  acknowledged_at   timestamptz
);
```

### 4.4 Tabelas de Relatórios (Fase 3)

```sql
-- Relatórios
CREATE TABLE reports (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id     uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  workspace_id  uuid NOT NULL REFERENCES workspaces(id),
  period_start  date NOT NULL,
  period_end    date NOT NULL,
  status        text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'pending_review', 'approved', 'published')),
  data_snapshot jsonb NOT NULL,   -- snapshot dos dados no momento da geração
  pdf_path      text,             -- path no Supabase Storage
  created_by    uuid REFERENCES auth.users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  approved_by   uuid REFERENCES auth.users(id),
  approved_at   timestamptz
);

-- Versões do relatório (histórico de regenerações)
CREATE TABLE report_versions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id     uuid NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  version       integer NOT NULL,
  data_snapshot jsonb NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Notas e comentários do gestor no relatório
CREATE TABLE report_notes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id  uuid NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  content    text NOT NULL,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
```

### 4.5 Tabelas de IA (Fase 4)

```sql
-- Análises geradas pela IA por campanha
CREATE TABLE ai_analyses (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id   uuid NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  workspace_id  uuid NOT NULL REFERENCES workspaces(id),
  generated_at  timestamptz NOT NULL DEFAULT now(),
  data_hash     text NOT NULL,  -- hash dos dados usados; detectar se precisa regenerar
  summary       text NOT NULL,
  suggestions   jsonb NOT NULL,  -- array de { category, text, metric_basis }
  model_used    text NOT NULL,
  input_tokens  integer,
  output_tokens integer
);

-- Ações tomadas sobre sugestões
CREATE TABLE ai_suggestion_actions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ai_analysis_id  uuid NOT NULL REFERENCES ai_analyses(id) ON DELETE CASCADE,
  suggestion_index integer NOT NULL,
  action          text NOT NULL CHECK (action IN ('applied', 'dismissed', 'in_review')),
  actioned_by     uuid NOT NULL REFERENCES auth.users(id),
  actioned_at     timestamptz NOT NULL DEFAULT now()
);
```

### 4.6 Tabelas de Criação de Campanhas (Fase 4/5)

```sql
-- Criativos uploadados
CREATE TABLE creatives (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  client_id    uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  filename     text NOT NULL,
  storage_path text NOT NULL,  -- path no Supabase Storage
  media_type   text NOT NULL,  -- 'image' | 'video'
  mime_type    text NOT NULL,
  file_size    bigint NOT NULL,
  width        integer,
  height       integer,
  duration_sec numeric,        -- apenas para vídeos
  uploaded_by  uuid NOT NULL REFERENCES auth.users(id),
  uploaded_at  timestamptz NOT NULL DEFAULT now()
);

-- Rascunhos de campanha
CREATE TABLE campaign_drafts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  ad_account_id   uuid NOT NULL REFERENCES ad_accounts(id),
  workspace_id    uuid NOT NULL REFERENCES workspaces(id),
  platform        text NOT NULL CHECK (platform IN ('meta', 'google')),
  name            text NOT NULL,
  objective       text NOT NULL,
  budget_type     text NOT NULL CHECK (budget_type IN ('daily', 'lifetime')),
  budget_amount   numeric NOT NULL,
  start_date      date,
  end_date        date,
  targeting       jsonb NOT NULL DEFAULT '{}',
  status          text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'publishing', 'published', 'failed')),
  external_id     text,         -- ID da campanha na plataforma após publicação
  publish_error   text,
  published_at    timestamptz,
  created_by      uuid NOT NULL REFERENCES auth.users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- Criativos vinculados a um rascunho
CREATE TABLE campaign_draft_creatives (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id    uuid NOT NULL REFERENCES campaign_drafts(id) ON DELETE CASCADE,
  creative_id uuid NOT NULL REFERENCES creatives(id),
  position    integer NOT NULL DEFAULT 0
);
```

### 4.7 Audit Log

```sql
CREATE TABLE audit_logs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid REFERENCES workspaces(id),
  user_id      uuid REFERENCES auth.users(id),
  action       text NOT NULL,       -- 'workspace.create', 'report.approve', etc.
  entity_type  text,
  entity_id    uuid,
  metadata     jsonb,
  ip_address   inet,
  created_at   timestamptz NOT NULL DEFAULT now()
);
```

---

## 5. Políticas RLS

### Função auxiliar (executa 1x por transação)

```sql
CREATE OR REPLACE FUNCTION get_user_workspace_id()
RETURNS uuid AS $$
  SELECT workspace_id FROM workspace_members
  WHERE user_id = auth.uid() AND role IN ('owner', 'super_admin')
  LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM workspace_members
    WHERE user_id = auth.uid() AND role = 'super_admin'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_client_id()
RETURNS uuid AS $$
  SELECT id FROM clients WHERE auth_user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;
```

### Políticas por tabela (padrão)

```sql
-- workspaces: Super Admin vê todos; Owner vê o próprio
CREATE POLICY "workspaces_select" ON workspaces FOR SELECT USING (
  is_super_admin()
  OR id = get_user_workspace_id()
);

-- clients: Super Admin vê todos do workspace; Owner vê os do próprio workspace;
--          Client vê apenas a si mesmo
CREATE POLICY "clients_select" ON clients FOR SELECT USING (
  is_super_admin()
  OR workspace_id = get_user_workspace_id()
  OR id = get_client_id()
);

-- campaigns: Super Admin e Owner veem pelo workspace; Client NÃO acessa
CREATE POLICY "campaigns_select" ON campaigns FOR SELECT USING (
  is_super_admin()
  OR workspace_id = get_user_workspace_id()
);

-- reports: Super Admin e Owner veem todos do workspace;
--          Client vê apenas os próprios com status = 'published'
CREATE POLICY "reports_select" ON reports FOR SELECT USING (
  is_super_admin()
  OR workspace_id = get_user_workspace_id()
  OR (client_id = get_client_id() AND status = 'published')
);

-- ad_account_tokens: NUNCA exposta ao cliente; apenas server-side via SECURITY DEFINER
-- (sem política SELECT pública — acesso apenas por funções internas)
```

---

## 6. Camada de Integração com Ads APIs

### Interface Comum (Adapter Pattern)

```typescript
// src/lib/ads/types.ts
interface AdPlatformAdapter {
  // Leitura
  getAccountInfo(accountId: string): Promise<AccountInfo>
  getCampaigns(accountId: string): Promise<Campaign[]>
  getDailyStats(accountId: string, dateRange: DateRange): Promise<DailyStat[]>
  
  // Escrita
  createCampaign(accountId: string, config: CampaignConfig): Promise<string>
  updateCampaignStatus(campaignId: string, status: CampaignStatus): Promise<void>
  uploadCreative(accountId: string, file: Buffer, meta: CreativeMeta): Promise<string>
}

// src/lib/ads/meta-adapter.ts
class MetaAdsAdapter implements AdPlatformAdapter { ... }

// src/lib/ads/google-adapter.ts
class GoogleAdsAdapter implements AdPlatformAdapter { ... }
```

### Gerenciamento de Tokens (server-side only)

```typescript
// src/lib/ads/token-manager.ts
// Nunca exportar tokens para o cliente — apenas usados dentro de Server Actions e Route Handlers

async function getDecryptedToken(adAccountId: string): Promise<string> {
  // 1. Busca token_id do Vault via query SECURITY DEFINER
  // 2. Descriptografa via pgsodium.decrypted_secrets
  // 3. Verifica expiração → refresh se necessário
  // 4. Retorna token em memória (never persisted in plaintext)
}
```

### Engine de Sincronização

```typescript
// src/lib/sync/sync-engine.ts
// Chamado pelo Vercel Cron: /api/cron/sync-campaigns

async function syncAllWorkspaces() {
  const accounts = await getActiveAdAccounts()  // all workspaces
  
  // Processa em batches de 5 para não estourar rate limits
  for (const batch of chunk(accounts, 5)) {
    await Promise.allSettled(batch.map(syncAccount))
  }
}

async function syncAccount(account: AdAccount) {
  try {
    const adapter = getAdapter(account.platform)  // meta ou google
    const token = await getDecryptedToken(account.id)
    
    const campaigns = await adapter.getCampaigns(account.externalAccountId)
    const stats = await adapter.getDailyStats(account.externalAccountId, last30Days())
    
    await upsertCampaigns(campaigns, account)
    await upsertStats(stats, account)
    await updateLastSynced(account.id)
  } catch (error) {
    await recordSyncError(account.id, classifyError(error))
    // Não relança — não bloqueia sync das outras contas
  }
}
```

---

## 7. Geração de PDF (Relatórios)

```typescript
// src/lib/reports/pdf-generator.ts
// Chamado em Route Handler: POST /api/reports/[id]/pdf

import { renderToStream } from '@react-pdf/renderer'
import { ReportDocument } from '@/components/pdf/report-document'

export async function generateReportPdf(report: Report): Promise<ReadableStream> {
  return renderToStream(<ReportDocument report={report} />)
}

// Route Handler
// app/api/reports/[id]/pdf/route.ts
export async function GET(req, { params }) {
  // 1. Valida sessão + workspace scope
  // 2. Busca relatório (verifica que status = published se for cliente)
  // 3. Gera stream de PDF
  // 4. Salva no Supabase Storage (cache)
  // 5. Retorna como response com Content-Type: application/pdf
}
```

---

## 8. Integração com IA (Anthropic)

```typescript
// src/lib/ai/campaign-analyzer.ts

import { generateObject } from 'ai'
import { z } from 'zod'

const SuggestionsSchema = z.object({
  summary: z.string(),
  trend: z.enum(['up', 'stable', 'down']),
  suggestions: z.array(z.object({
    category: z.enum(['pause', 'scale_budget', 'test_creative', 'review_targeting']),
    text: z.string(),
    metric_basis: z.string(),
  }))
})

export async function analyzeCampaign(campaign: Campaign, stats: DailyStat[]) {
  const dataHash = computeHash(campaign, stats)
  
  // Cache: não regenerar se dados não mudaram desde última análise
  const cached = await getCachedAnalysis(campaign.id, dataHash)
  if (cached) return cached
  
  const { object } = await generateObject({
    model: 'anthropic/claude-sonnet-4-6',  // via Vercel AI Gateway
    schema: SuggestionsSchema,
    prompt: buildPrompt(campaign, stats),   // contexto por objetivo
  })
  
  await persistAnalysis(campaign.id, dataHash, object)
  return object
}

function buildPrompt(campaign: Campaign, stats: DailyStat[]): string {
  // Constrói prompt em português com:
  // - Objetivo da campanha
  // - Métricas dos últimos 30 dias
  // - Comparativo com período anterior
  // - Instrução de saída estruturada
}
```

---

## 9. Estrutura de Diretórios do Projeto

```
src/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── auth/callback/route.ts
│   ├── (admin)/
│   │   └── dashboard/
│   │       ├── page.tsx
│   │       └── workspaces/
│   ├── (workspace)/
│   │   └── workspace/[id]/
│   │       ├── layout.tsx
│   │       ├── page.tsx            ← Monitor de verbas
│   │       ├── clients/
│   │       ├── reports/
│   │       ├── ai/
│   │       └── campaigns/
│   ├── (client)/
│   │   └── client/reports/
│   └── api/
│       ├── auth/
│       │   ├── callback/
│       │   └── invite/
│       ├── oauth/
│       │   ├── meta/callback/
│       │   └── google/callback/
│       ├── reports/[id]/pdf/
│       ├── campaigns/[id]/publish/
│       └── cron/
│           ├── sync-campaigns/
│           ├── check-alerts/
│           └── generate-monthly-reports/
│
├── components/
│   ├── ui/                         ← shadcn/ui components
│   ├── pdf/
│   │   └── report-document.tsx     ← @react-pdf/renderer template
│   ├── charts/                     ← Recharts wrappers
│   ├── dashboard/
│   ├── reports/
│   ├── campaigns/
│   └── client-panel/
│
├── lib/
│   ├── supabase/
│   │   ├── client.ts               ← browser client
│   │   ├── server.ts               ← server client (SSR/RSC)
│   │   └── middleware.ts           ← auth middleware
│   ├── ads/
│   │   ├── types.ts                ← AdPlatformAdapter interface
│   │   ├── meta-adapter.ts
│   │   ├── google-adapter.ts
│   │   └── token-manager.ts       ← server-only
│   ├── sync/
│   │   └── sync-engine.ts
│   ├── reports/
│   │   └── pdf-generator.ts
│   ├── ai/
│   │   └── campaign-analyzer.ts
│   └── email/
│       └── templates/
│
├── middleware.ts                    ← auth guard + role routing
├── emails/                         ← React Email templates
│   ├── invite.tsx
│   ├── report-ready.tsx
│   └── alert.tsx
│
└── supabase/
    ├── migrations/                  ← SQL migrations versionadas
    └── seed.sql
```

---

## 10. Variáveis de Ambiente

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=        # apenas server-side

# Meta Ads API
META_APP_ID=
META_APP_SECRET=
META_REDIRECT_URI=

# Google Ads API
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_DEVELOPER_TOKEN=
GOOGLE_REDIRECT_URI=

# Resend (email)
RESEND_API_KEY=
EMAIL_FROM=noreply@advezo.com.br

# Anthropic / Vercel AI Gateway
ANTHROPIC_API_KEY=               # ou VERCEL_AI_GATEWAY_KEY

# Cron Security
CRON_SECRET=                     # header de autenticação dos cron jobs
```

---

## 11. Fluxo de Deploy

```
Local dev → git push → Vercel Preview → Review → Merge → Vercel Production

Supabase:
- supabase db diff → gera migration SQL
- supabase db push → aplica em staging
- CI verifica migrations antes do deploy em produção
```

---

## 12. Decisões de Arquitetura — Registro de ADRs

| ADR | Decisão | Motivo |
|---|---|---|
| ADR-01 | Adapter pattern para Meta e Google | Extensível para TikTok/Pinterest na v2; isola mudanças de API |
| ADR-02 | Tokens OAuth no Supabase Vault (pgsodium) | Criptografia em repouso no nível do banco; tokens jamais em plaintext em código |
| ADR-03 | Snapshot dos dados no relatório (não referência ao vivo) | Relatório aprovado não muda após aprovação; integridade do que o cliente recebe |
| ADR-04 | Server Actions para mutações CRUD | Elimina route handlers desnecessários; type-safe end-to-end com Zod |
| ADR-05 | Cache de análises de IA por hash dos dados | Evita custo recorrente de tokens para dados que não mudaram |
| ADR-06 | RLS como único mecanismo de isolamento | Garantia no nível do banco; não depende de código de aplicação |
| ADR-07 | PDF server-side com @react-pdf/renderer | Sem headless browser; roda no Vercel sem camada extra |
| ADR-08 | Vercel Cron para sync jobs | Nativo na plataforma; sem infra extra; timeout de 300s suficiente para batches |
