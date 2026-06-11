# Frontend Specification — Advezo v1
**Versão:** 1.0  
**Data:** 2026-06-08  
**Stack:** Next.js 15 · Tailwind CSS · shadcn/ui · Inter · Lucide Icons

---

## 1. Princípios de Design

| Princípio | Aplicação prática |
|---|---|
| **Controle de um olhar** | Informações mais críticas (status, alerta, saldo) devem ser legíveis antes do scroll |
| **Hierarquia sem barulho** | Cor e peso tipográfico comunicam importância. Nenhum elemento decorativo sem função |
| **Densidade inteligente** | Tabelas são densas por necessidade. Cards têm respiro. O contraste cria separação, não o espaço em branco excessivo |
| **Estado sempre visível** | Cada conta, cliente e campanha tem um estado claro. Sem ambiguidade sobre o que está ativo |
| **Ação contextual** | Ações aparecem onde os dados estão — não em menus separados |

---

## 2. Layout System

### 2.1 Shell (Desktop ≥ 1024px)

```
┌─────────────────────────────────────────────────────────────────────┐
│ HEADER (h: 56px, bg: white, border-bottom: zinc.200)                │
│ [≡ Logo]  Título da página / Breadcrumb          [🔔] [avatar ▾]   │
├──────────────────┬──────────────────────────────────────────────────┤
│ SIDEBAR          │ MAIN CONTENT                                      │
│ (w: 240px        │ (flex-1, bg: zinc.50, overflow-y: auto)          │
│  bg: white       │                                                   │
│  border-right:   │  ┌─────────────────────────────────────────────┐ │
│  zinc.200)       │  │ Page Header (padding: 24px 24px 0)          │ │
│                  │  │ h1 + optional subtitle + actions             │ │
│ ── Nav items ──  │  └─────────────────────────────────────────────┘ │
│                  │                                                   │
│ [icon] Item      │  ┌─────────────────────────────────────────────┐ │
│ [icon] Item ←act │  │ Content Area (padding: 24px)                │ │
│ [icon] Item      │  │                                              │ │
│                  │  │                                              │ │
│ ── Bottom ──     │  └─────────────────────────────────────────────┘ │
│ [icon] Settings  │                                                   │
│ [icon] Ajuda     │                                                   │
└──────────────────┴──────────────────────────────────────────────────┘
```

**Comportamentos do Sidebar:**
- Colapsa para 64px (só ícones) via toggle no header
- Estado colapsado persiste em `localStorage`
- Tooltip com label ao hover em modo colapsado
- Item ativo: `bg: brand.50, text: brand.600, border-left: 2px solid brand.500`
- Item hover: `bg: zinc.50, text: zinc.800`

### 2.2 Shell (Mobile < 768px)

```
┌───────────────────────────────────────┐
│ HEADER (h: 56px)                      │
│ [←] Título                  [🔔] [⋮] │
├───────────────────────────────────────┤
│                                       │
│ MAIN CONTENT                          │
│ (padding: 16px, bg: zinc.50)          │
│                                       │
│                                       │
│                                       │
│                                       │
├───────────────────────────────────────┤
│ BOTTOM NAV (h: 64px, bg: white,       │
│ border-top: zinc.200)                 │
│  [🏠]   [📊]   [📄]   [⚡]   [👤]  │
│  Home  Monitor  Rel.  Camps.  Perfil  │
└───────────────────────────────────────┘
```

### 2.3 Navegação por Role

**Super Admin:**
```
Sidebar:
  Dashboard        /dashboard
  Workspaces       /dashboard/workspaces
  Monitor Global   /dashboard/monitor
  Relatórios       /dashboard/reports
  ─────
  Configurações    /dashboard/settings
```

**Owner (Agência):**
```
Sidebar:
  Overview         /workspace/[id]
  Clientes         /workspace/[id]/clients
  Monitor          /workspace/[id]/monitor
  Relatórios       /workspace/[id]/reports
  Campanhas        /workspace/[id]/campaigns
  ─────
  Configurações    /workspace/[id]/settings
```

**Client (Portal simplificado — sem sidebar):**
```
Header simples + nav minimal:
  Relatórios       /client/reports
  Perfil           /client/profile
```

---

## 3. Wireframes High-Fidelity

---

### 3.1 Tela de Login

```
┌─────────────────────────────────────────────────────────────────────┐
│                    bg: zinc.50, h: 100vh                            │
│                                                                     │
│                                                                     │
│              ┌─────────────────────────────────────┐               │
│              │  bg: white  shadow-md  rounded-xl   │               │
│              │  padding: 40px  w: 400px            │               │
│              │                                     │               │
│              │     ●── ADVEZO                      │               │
│              │     (marca indigo + wordmark)        │               │
│              │     mt: 0  mb: 32px                 │               │
│              │                                     │               │
│              │  ┌───────────────────────────────┐  │               │
│              │  │ Email                         │  │               │
│              │  │ ________________________________│  │               │
│              │  │ text: sm  placeholder: zinc.400│  │               │
│              │  └───────────────────────────────┘  │               │
│              │  mt: 16px                           │               │
│              │  ┌───────────────────────────────┐  │               │
│              │  │ Senha                         │  │               │
│              │  │ _________________ [👁]        │  │               │
│              │  └───────────────────────────────┘  │               │
│              │                                     │               │
│              │  [Esqueci a senha]     text-brand   │               │
│              │                    text: xs  right │               │
│              │  mt: 24px                           │               │
│              │  ┌───────────────────────────────┐  │               │
│              │  │      Entrar          [→]      │  │               │
│              │  │   bg: brand.500  text: white   │  │               │
│              │  │   w: full  h: 40px  rounded-md │  │               │
│              │  └───────────────────────────────┘  │               │
│              │                                     │               │
│              │  ─────────── ou ─────────────       │               │
│              │   text: xs  zinc.400  mt: 16px      │               │
│              │                                     │               │
│              │  ┌───────────────────────────────┐  │               │
│              │  │  [G]  Continuar com Google    │  │               │
│              │  │  bg: white  border: zinc.200   │  │               │
│              │  │  text: zinc.800  h: 40px       │  │               │
│              │  └───────────────────────────────┘  │               │
│              │                                     │               │
│              └─────────────────────────────────────┘               │
│                                                                     │
│              © 2026 Advezo · text: xs · zinc.400                   │
└─────────────────────────────────────────────────────────────────────┘
```

**Estados:**
- **Loading:** Botão "Entrar" mostra spinner, disabled durante request
- **Error:** Banner vermelho acima do formulário: `"Email ou senha inválidos"` — sem indicar qual campo está errado
- **Success:** Fade out do card + redirect automático

**Comportamentos:**
- `Enter` no campo senha submete o formulário
- Após 5 tentativas: exibe `"Muitas tentativas. Aguarde 15 minutos."` e desabilita botão com countdown
- Redirect de `?redirect=/workspace/[id]` respeitado após login bem-sucedido
- Google OAuth: abre popup (não navega na aba)

---

### 3.2 Dashboard Super Admin — Visão Global

```
┌─────────────────────────────────────────────────────────────────────┐
│ HEADER                                                               │
│ [≡ ●ADVEZO]   Dashboard                           [🔔 3] [KS ▾]  │
├──────────────────┬──────────────────────────────────────────────────┤
│ SIDEBAR          │                                                   │
│                  │  ┌─────────────────────────────────────────────┐ │
│ ● Dashboard ←    │  │ Dashboard                   [+ Novo Workspace│ │
│   Workspaces     │  │ text: 2xl  semibold         [botão outline] │ │
│   Monitor        │  └─────────────────────────────────────────────┘ │
│   Relatórios     │                                                   │
│                  │  ── KPI Cards ──────────────────────────────────  │
│                  │  ┌──────────────┐ ┌──────────────┐ ┌──────────┐ │
│                  │  │ Workspaces   │ │ Contas Ativas│ │ Alertas  │ │
│                  │  │ Ativos       │ │              │ │ Hoje     │ │
│                  │  │             │ │              │ │          │ │
│                  │  │  8           │ │  47          │ │  5       │ │
│                  │  │ text: 3xl   │ │ text: 3xl   │ │text: 3xl  │ │
│                  │  │ mono        │ │ mono        │ │mono danger│ │
│                  │  │             │ │              │ │          │ │
│                  │  │ +2 este mês │ │ ↑ 3 semana  │ │ ↑ desde  │ │
│                  │  │ text: xs    │ │ success.600 │ │ ontem    │ │
│                  │  │ zinc.400    │ │             │ │          │ │
│                  │  └──────────────┘ └──────────────┘ └──────────┘ │
│                  │                                                   │
│                  │  ── Workspaces ─────────────────── [Ver todos] ─  │
│                  │                                                   │
│                  │  ┌────────────────────────────────────────────┐  │
│                  │  │ Filtro:  [Todos ▾]  [Pesquisar workspace…] │  │
│                  │  ├────────┬────────────┬──────┬───────┬───────┤  │
│                  │  │Workspace│Clientes   │Contas│Alertas│Status │  │
│                  │  ├────────┼────────────┼──────┼───────┼───────┤  │
│                  │  │●Agência │ 12 clientes│  18  │  ●2   │Ativo  │  │
│                  │  │ Alpha  │ text: sm   │      │danger │badge  │  │
│                  │  ├────────┼────────────┼──────┼───────┼───────┤  │
│                  │  │●Agência │ 8 clientes │  11  │  ○0   │Ativo  │  │
│                  │  │ Beta   │            │      │zinc   │badge  │  │
│                  │  ├────────┼────────────┼──────┼───────┼───────┤  │
│                  │  │●Próprio │ 6 clientes │   9  │  ●1   │Ativo  │  │
│                  │  │        │ (privado)  │      │warning│       │  │
│                  │  ├────────┼────────────┼──────┼───────┼───────┤  │
│                  │  │ Nexus  │ 3 clientes │   4  │  ○0   │[Arqui-│  │
│                  │  │        │            │      │       │ vado] │  │
│                  │  └────────┴────────────┴──────┴───────┴───────┘  │
│                  │                                                   │
│                  │  ── Alertas Recentes ──────────────────────────── │
│                  │  ┌────────────────────────────────────────────┐  │
│                  │  │ ● Conta "Nike BR" (Agência Alpha) atingiu  │  │
│                  │  │   82% do orçamento mensal · 2h atrás [→]  │  │
│                  │  │ ─────────────────────────────────────────  │  │
│                  │  │ ● Conta "Loja XYZ" — token Meta expirado  │  │
│                  │  │   · 4h atrás · [Reconectar conta] [→]     │  │
│                  │  └────────────────────────────────────────────┘  │
└──────────────────┴──────────────────────────────────────────────────┘
```

**Comportamentos:**
- Clique em linha de workspace → navega para `/dashboard/workspaces/[id]`
- Badge de alerta com número: `danger` se alertas críticos, `warning` se atenção, `zinc` se nenhum
- Cards KPI têm tooltip com breakdown ao hover
- Filtro de workspace por status (ativo/arquivado) via Select
- "Ver todos" leva para `/dashboard/workspaces` com tabela expandida

**Estado Empty:** Apenas 1 workspace (o próprio). Banner de onboarding: `"Crie um workspace para começar a atender agências parceiras"` + botão.

---

### 3.3 Dashboard de Workspace — Owner / Visão da Agência

```
┌─────────────────────────────────────────────────────────────────────┐
│ HEADER                                                               │
│ [≡ ●ADVEZO]   Agência Alpha                      [🔔 2] [MB ▾]  │
├──────────────────┬──────────────────────────────────────────────────┤
│ SIDEBAR          │                                                   │
│                  │  ┌──────────────────────────────────────────────┐│
│   Overview ←     │  │ Agência Alpha             [+ Novo Cliente]   ││
│   Clientes       │  │ 12 clientes · 18 contas · última sync 5m atrás│
│   Monitor        │  └──────────────────────────────────────────────┘│
│   Relatórios     │                                                   │
│   Campanhas      │  ── KPI Cards ─────────────────────────────────── │
│                  │  ┌──────────────┐┌──────────────┐┌─────────────┐ │
│                  │  │Gasto Mensal  ││Saldo Total   ││Alertas      │ │
│                  │  │ Total        ││ Restante     ││ Ativos      │ │
│                  │  │              ││              ││             │ │
│                  │  │ R$ 47.320    ││ R$ 28.180    ││     2       │ │
│                  │  │ text: 3xl   ││ text: 3xl   ││ danger      │ │
│                  │  │ mono        ││ mono        ││             │ │
│                  │  │             ││              ││             │ │
│                  │  │ de R$75.500  ││ 37% restante││ 10 contas   │ │
│                  │  │ text: xs    ││ warning.600 ││ saudáveis   │ │
│                  │  └──────────────┘└──────────────┘└─────────────┘ │
│                  │                                                   │
│                  │  ── Clientes ──────────────── [🔍] [Filtrar ▾] ─  │
│                  │                                                   │
│                  │  ┌────────────────────────────────────────────┐  │
│                  │  │ Cliente     │Plataformas│Gasto / Orçamento │Sta│
│                  │  ├─────────────┼───────────┼──────────────────┼───┤
│                  │  │ Nike Brasil │ [M][G]    │████████░░ 82%    │⚠️ │
│                  │  │ 3 contas   │           │R$41.000/R$50.000 │   │
│                  │  ├─────────────┼───────────┼──────────────────┼───┤
│                  │  │ Startup ABC │ [M]       │██████░░░░ 61%    │✓  │
│                  │  │ 1 conta    │           │R$9.150/R$15.000  │   │
│                  │  ├─────────────┼───────────┼──────────────────┼───┤
│                  │  │ Loja XYZ   │ [M][G]    │ ░░░░░░░░░░ —     │⚡ │
│                  │  │ 2 contas   │  ⚠️ erro  │Token expirado    │   │
│                  │  └─────────────┴───────────┴──────────────────┴───┘
│                  │                                                   │
│                  └──────────────────────────────────────────────────┘
└──────────────────┴──────────────────────────────────────────────────┘
```

**Legenda da barra de progresso:**
- Verde (`success.500`): 0–60%
- Amarelo (`warning.500`): 61–85%
- Vermelho (`danger.500`): 86%+
- Cinza: conta pausada ou com erro

**Ícone de plataforma:** `[M]` = badge azul Meta, `[G]` = badge Google colorido. Se token expirado, badge amarelo com ⚠️.

**Clique na linha de cliente:** Expande painel lateral ou navega para `/workspace/[id]/clients/[clientId]`.

---

### 3.4 Monitor de Verbas e Alertas

```
┌─────────────────────────────────────────────────────────────────────┐
│ HEADER                                                               │
│ [≡ ●ADVEZO]   Monitor de Verbas               [🔔 5] [KS ▾]      │
├──────────────────┬──────────────────────────────────────────────────┤
│ SIDEBAR          │                                                   │
│   Monitor ←      │  ┌─────────────────────────────────────────────┐ │
│                  │  │ Monitor de Verbas              [Configurar ▾]│ │
│                  │  └─────────────────────────────────────────────┘ │
│                  │                                                   │
│                  │  ── Filtros ─────────────────────────────────────  │
│                  │  [Workspace: Todos ▾] [Cliente ▾] [Meta/Google ▾]│ │
│                  │  [Período: Junho 2026 ▾]   [Problemáticas ☐]     │ │
│                  │                                                   │
│                  │  ── Sumário ─────────────────────────────────────  │
│                  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────┐ │
│                  │  │Total     │ │Saldo     │ │Alertas   │ │Inat. │ │
│                  │  │Gasto     │ │Restante  │ │Ativos    │ │      │ │
│                  │  │R$98.440  │ │R$52.060  │ │   5      │ │  3   │ │
│                  │  │ mono     │ │ mono     │ │danger    │ │zinc  │ │
│                  │  └──────────┘ └──────────┘ └──────────┘ └──────┘ │
│                  │                                                   │
│                  │  ┌─────────────────────────────────────────────┐ │
│                  │  │  TABELA PRINCIPAL                           │ │
│                  │  ├───────┬──────────────┬───┬────────────┬─────┤ │
│                  │  │Client │Conta / Platf.│ % │Gasto/Saldo │Proj.│ │
│                  │  ├───────┼──────────────┼───┼────────────┼─────┤ │
│                  │  │Nike   │Nike BR Meta  │82%│R$41k/R$9k  │ ↑   │ │
│                  │  │Brasil │[M] warning   │███│████████░░  │over │ │
│                  │  │       ├──────────────┼───┼────────────┼─────┤ │
│                  │  │       │Nike BR Google│45%│R$6.7k/R$8k │ →   │ │
│                  │  │       │[G] healthy   │███│████░░░░░░  │ok   │ │
│                  │  ├───────┼──────────────┼───┼────────────┼─────┤ │
│                  │  │Loja   │Loja XYZ Meta │ — │Token expir.│ —   │ │
│                  │  │XYZ    │[M] ⚠️ erro   │   │[Reconectar]│     │ │
│                  │  ├───────┼──────────────┼───┼────────────┼─────┤ │
│                  │  │Startup│StartupABC    │61%│R$9.1k/R$5.9│ →   │ │
│                  │  │ABC    │[M] normal    │███│██████░░░░  │ok   │ │
│                  │  ├───────┼──────────────┼───┼────────────┼─────┤ │
│                  │  │Marca  │Marca D Meta  │ P │Pausada     │ P   │ │
│                  │  │D      │[M] pausada   │   │R$0 / R$10k │     │ │
│                  │  └───────┴──────────────┴───┴────────────┴─────┘ │
│                  │  Sync: há 8 min · [Atualizar agora]               │
└──────────────────┴──────────────────────────────────────────────────┘
```

**Colunas da tabela (desktop):**
| Col | Conteúdo | Largura |
|---|---|---|
| Cliente | Avatar initials + nome | 160px |
| Conta + Plataforma | Nome da conta + ícone plataforma + badge de status | 200px |
| % Consumido | Progress bar colorida + percentual | 120px |
| Gasto / Saldo | Valores em mono (R$ formatado) | 160px |
| Projeção | Ícone de tendência (↑↓→) + label (No limite / Vai sobrar / Vai exceder) | 120px |
| Ações | [🔔 Alerta] [⋮ mais] | 80px |

**Colunas da tabela (mobile, 375px):**
- Mostrar apenas: Cliente + % (barra) + Status badge
- Row expand mostra: conta, gasto, saldo, projeção

**Comportamento da projeção:**
- `→ No ritmo`: burn rate atual leva ao fim do mês dentro do orçamento (±10%)
- `↑ Vai exceder`: projetado > orçamento. Texto em `danger.600`
- `↓ Vai sobrar`: projetado < 80% do orçamento. Texto em `zinc.500`
- `P Pausada`: sem gasto registrado, status paused na plataforma
- `— Erro`: token expirado ou falha de sync

**Hover em linha:** Mostra botão de ação inline: `[Configurar alerta]` e `[Ver conta]`

**Alerta configurado:** Ícone de sino com ● se alerta ativo, cor do ● indica threshold (warning ou danger)

---

### 3.5 Relatório — Visão do Gestor

```
┌─────────────────────────────────────────────────────────────────────┐
│ HEADER                                                               │
│ [≡ ●ADVEZO]   Relatórios > Nike Brasil > Jun 2026  [🔔][KS ▾]    │
├──────────────────┬──────────────────────────────────────────────────┤
│ SIDEBAR          │                                      ┌──────────┐ │
│   Relatórios ←   │                                      │PAINEL DE │ │
│                  │  ┌───────────────────────────────┐   │APROVAÇÃO │ │
│                  │  │ Nike Brasil                   │   │          │ │
│                  │  │ Relatório · Junho 2026        │   │Status:   │ │
│                  │  │ Meta Ads + Google Ads         │   │[Em revisão│ │
│                  │  │                               │   │badge warn.│ │
│                  │  │ [Em revisão ▾] badge          │   │          │ │
│                  │  │ Gerado 08/06 · por Kaio S.    │   │──────────│ │
│                  │  └───────────────────────────────┘   │Notas (2) │ │
│                  │                                       │          │ │
│                  │  ── Ações ────────────────────────    │● Revisar │ │
│                  │  [✓ Aprovar e publicar]               │métricas  │ │
│                  │  brand.500 button                     │do Google │ │
│                  │  [↻ Regenerar]  [✗ Rejeitar]          │08/06 10h │ │
│                  │  outline buttons                       │          │ │
│                  │  ──────────────────────────────────   │──────────│ │
│                  │                                       │+ Adicionar│ │
│                  │  ── Sumário do Período ─────────────   │nota...   │ │
│                  │  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐  │__________│ │
│                  │  │Gasto │ │Impres│ │Clicks│ │CPM   │  │          │ │
│                  │  │Total │ │sões  │ │      │ │médio │  │[Salvar]  │ │
│                  │  │      │ │      │ │      │ │      │  └──────────┘ │
│                  │  │R$47k │ │2.1M  │ │18.4k │ │R$22  │  │
│                  │  │vs mês│ │      │ │      │ │      │  │
│                  │  │ant.  │ │+12%↑ │ │+8% ↑ │ │-5% ↓ │  │
│                  │  └──────┘ └──────┘ └──────┘ └──────┘  │
│                  │                                        │
│                  │  ── Meta Ads ──────────────────────────│
│                  │  ┌─────────────────────────────────┐  │
│                  │  │ [Gráfico de linha: gasto diário] │  │
│                  │  │ h: 200px  Recharts               │  │
│                  │  └─────────────────────────────────┘  │
│                  │  ┌────────┬────────┬────────┬────────┐ │
│                  │  │Campanha│Gasto   │Clicks  │CPC     │ │
│                  │  ├────────┼────────┼────────┼────────┤ │
│                  │  │Camp. A │R$28.4k │10.2k   │R$2,78  │ │
│                  │  │Camp. B │R$12.7k │5.1k    │R$2,49  │ │
│                  │  └────────┴────────┴────────┴────────┘ │
│                  │                                        │
│                  │  ── Google Ads ─────────────────────── │
│                  │  [mesmo padrão de seção acima]         │
└──────────────────┴──────────────────────────────────────────────────┘
```

**Painel de Aprovação (right panel, w: 360px):**
- Visível em desktop (lg+) como painel lateral fixo
- Em mobile/tablet: Sheet que abre por baixo ou botão floating "Aprovar"

**Fluxo de Aprovação:**
1. Status inicial: `Em revisão` (badge warning)
2. Gestor adiciona notas opcionais (textarea + botão Salvar)
3. Click `Aprovar e publicar`:
   - Confirma com Dialog: `"Liberar relatório para Nike Brasil? O cliente receberá um email de notificação."`
   - Botões: `[Cancelar]` + `[Confirmar e publicar]`
   - On confirm: status muda para `Publicado` (badge success), email disparado
4. `Rejeitar`: status volta para `Rascunho`, permite regeneração

**Estados do relatório:**
- `Rascunho`: cinza, sem ações de aprovação
- `Em revisão`: warning badge, ações disponíveis
- `Publicado`: success badge, ações: `[Exportar PDF]` `[Ver como cliente]`

---

### 3.6 Relatório — Visão do Cliente

```
┌─────────────────────────────────────────────────────────────────────┐
│ HEADER SIMPLIFICADO (bg: white, border-bottom: zinc.200)             │
│ [Logo Agência Alpha]            Relatórios  [Nike Brasil ▾] [👤]   │
├─────────────────────────────────────────────────────────────────────┤
│ bg: zinc.50                                                          │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │ Nike Brasil                                                  │   │
│  │ Relatório de Performance · Junho 2026                       │   │
│  │ Meta Ads + Google Ads                                       │   │
│  │                                         [⬇ Baixar PDF]     │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  ── Resumo do Mês ─────────────────────────────────────────────     │
│  ┌────────────────┐ ┌────────────────┐ ┌────────────────┐          │
│  │  Investimento  │ │   Impressões   │ │     Cliques    │          │
│  │                │ │                │ │                │          │
│  │  R$ 47.320     │ │   2.180.400    │ │    18.420      │          │
│  │  text: 3xl     │ │                │ │                │          │
│  │  mono          │ │                │ │                │          │
│  │                │ │                │ │                │          │
│  │  ← R$43.100    │ │  ↑ 12% vs     │ │  ↑ 8% vs       │          │
│  │  mês anterior  │ │  mês anterior  │ │  mês anterior  │          │
│  └────────────────┘ └────────────────┘ └────────────────┘          │
│                                                                     │
│  ─────────────────────────────────────────────────────────────     │
│  ┌──────────────────────────────────────────────────────────┐       │
│  │ [Gráfico de barras: Gasto por semana]                    │       │
│  │ bg: white  border: zinc.200  rounded-lg  h: 240px        │       │
│  │ Labels: S1 S2 S3 S4  Cores: brand.400                    │       │
│  └──────────────────────────────────────────────────────────┘       │
│                                                                     │
│  ── Nota do Gestor ──────────────────────────────────────────────   │
│  ┌──────────────────────────────────────────────────────────┐       │
│  │ 💬 "Junho foi um mês forte para conversões. Campanha     │       │
│  │  B superou expectativas. Recomendo aumentar orçamento    │       │
│  │  em julho."                                              │       │
│  │  bg: brand.50  border-left: 2px solid brand.300          │       │
│  │  text: zinc.700  padding: 16px  rounded-md               │       │
│  └──────────────────────────────────────────────────────────┘       │
│                                                                     │
│  ── Campanhas ───────────────────────────────────────────────────   │
│  [detalhe simplificado — sem CPM, sem targeting, sem IDs externos]  │
│  ┌─────────────────────────────────────────────────────────┐       │
│  │ Campanha         │ Investido   │ Resultados   │ Status  │       │
│  ├──────────────────┼─────────────┼──────────────┼─────────┤       │
│  │ Branding Junho   │ R$ 28.420   │ 1.2M impress.│ Ativa ● │       │
│  │ Conversão Produto│ R$ 18.900   │ 312 vendas   │ Ativa ● │       │
│  └──────────────────┴─────────────┴──────────────┴─────────┘       │
│                                                                     │
│  [⬇ Baixar relatório completo em PDF]                              │
│  text-center  mt: 32px  button outline  brand                       │
└─────────────────────────────────────────────────────────────────────┘
```

**Diferenças da visão do cliente vs. gestor:**
- Sem sidebar de navegação operacional
- Sem dados de CPM, CPC, CTR brutos — apenas KPIs de negócio
- Notas do gestor exibidas em bloco destacado (citação visual)
- Sem status de aprovação, sem ações de modificação
- Sem IDs externos, contas não identificadas por ID técnico
- "Baixar PDF" sempre visível (sticky footer em mobile)

---

### 3.7 Criação de Campanha — Multi-Step

```
┌─────────────────────────────────────────────────────────────────────┐
│ HEADER                                                               │
│ [≡ ●ADVEZO]   Campanhas > Nova Campanha           [🔔][KS ▾]      │
├──────────────────┬──────────────────────────────────────────────────┤
│ SIDEBAR          │                                                   │
│   Campanhas ←    │  ┌─────────────────────────────────────────────┐ │
│                  │  │ Nova Campanha                               │ │
│                  │  └─────────────────────────────────────────────┘ │
│                  │                                                   │
│                  │  ── Progress Steps ──────────────────────────    │
│                  │                                                   │
│                  │  ●──────●──────○──────○──────○                  │
│                  │ [1]    [2]    [3]    [4]    [5]                 │
│                  │ Destino Config. Segmenta. Criativos Revisão      │
│                  │ done   active  pending  pending   pending        │
│                  │                                                   │
│                  │  (● = concluído brand.500, ○ = zinc.300)        │
│                  │                                                   │
│                  │  ──── STEP 2: Configuração ────────────────────  │
│                  │                                                   │
│                  │  Plataforma: Meta Ads · Cliente: Nike Brasil     │
│                  │  Conta: Nike BR Principal (R$ 9.200 disponível) │
│                  │                                                   │
│                  │  ┌─────────────────────────────────────────────┐ │
│                  │  │ Nome da Campanha *                          │ │
│                  │  │ [Nike - Conversão Julho 2026_______________]│ │
│                  │  │                                             │ │
│                  │  │ Objetivo *                                  │ │
│                  │  │ [● Conversões  ○ Leads  ○ Tráfego  ○ Alcance│ │
│                  │  │                                             │ │
│                  │  │ Tipo de Orçamento *                         │ │
│                  │  │ [● Diário  ○ Total da Campanha]             │ │
│                  │  │                                             │ │
│                  │  │ Valor *                                     │ │
│                  │  │ [R$] [1.500_________________________]       │ │
│                  │  │                                             │ │
│                  │  │ Período *                                   │ │
│                  │  │ Início: [01/07/2026_____] [📅]             │ │
│                  │  │ Fim:    [31/07/2026_____] [📅]  Opcional   │ │
│                  │  └─────────────────────────────────────────────┘ │
│                  │                                                   │
│                  │  ┌────────────────────────────┬────────────────┐ │
│                  │  │  [← Voltar]                │  [Próximo →]  │ │
│                  │  │  text button               │  brand button  │ │
│                  │  └────────────────────────────┴────────────────┘ │
└──────────────────┴──────────────────────────────────────────────────┘
```

**Steps e seus conteúdos:**

| Step | Label | Conteúdo |
|---|---|---|
| 1 | Destino | Selecionar cliente, conta de ads, plataforma (Meta / Google) |
| 2 | Configuração | Nome, objetivo, tipo de orçamento, valor, período |
| 3 | Segmentação | Localização, faixa etária, gênero, interesses (lista predefinida) |
| 4 | Criativos | Upload de imagens/vídeos, biblioteca de criativos reutilizáveis |
| 5 | Revisão | Sumário de tudo + botão Publicar |

**Step 4 — Upload de Criativos:**
```
┌───────────────────────────────────────────────────────┐
│ Criativos                                             │
│                                                       │
│ ┌─────────────────────────────────────────────────┐  │
│ │         ↑                                       │  │
│ │   Arraste arquivos aqui ou [Selecionar arquivos] │  │
│ │   JPG, PNG, MP4, MOV · Máx 30MB (imagens)      │  │
│ │   bg: zinc.50  border: 2px dashed zinc.300      │  │
│ │   hover: border-brand.400 bg: brand.50          │  │
│ └─────────────────────────────────────────────────┘  │
│                                                       │
│ Biblioteca (últimos uploads para Nike Brasil):        │
│ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐                │
│ │[img] │ │[img] │ │[vid] │ │[img] │                │
│ │thumb │ │thumb │ │ ▶ 15s│ │thumb │                │
│ │ ○    │ │ ●    │ │ ●    │ │ ○    │                │
│ └──────┘ └──────┘ └──────┘ └──────┘                │
│ ○ não selecionado  ● selecionado (brand.500 ring)   │
└───────────────────────────────────────────────────────┘
```

**Step 5 — Revisão e Publicação:**
```
┌──────────────────────────────────────────────────────────┐
│ Revisão                                                  │
│                                                          │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ Nike - Conversão Julho 2026                        │ │
│ │ Meta Ads · Nike BR Principal                       │ │
│ │                                                     │ │
│ │ Objetivo:    Conversões                             │ │
│ │ Orçamento:   R$ 1.500/dia                          │ │
│ │ Período:     01/07 → 31/07/2026                    │ │
│ │ Segmentação: Brasil · 25–45 anos · Ambos           │ │
│ │ Criativos:   2 imagens, 1 vídeo selecionados       │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                          │
│ ┌──────────────────────────────────────────────────────┐ │
│ │  [← Editar]     [🚀 Publicar Campanha]              │ │
│ │  outline         bg: brand.500  h: 44px             │ │
│ └──────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────┘
```

**Estado pós-publicação:**
```
[Modal ou toast de sucesso]:
"Campanha publicada com sucesso ✓"
"Nike - Conversão Julho 2026 está ativa na Meta Ads."
[Ver no Meta Ads Manager →]  [Ver histórico]
```

---

### 3.8 Mobile — Dashboard e Alertas (375px)

```
┌─────────────────────────────┐
│ STATUS BAR (native)         │
├─────────────────────────────┤
│ HEADER (h: 56px)            │
│ ●ADVEZO  Junho 2026 [🔔 5] │
├─────────────────────────────┤
│                             │
│ ─ BANNER DE ALERTA ─        │
│ ┌─────────────────────────┐ │
│ │⚠️ 5 contas precisam     │ │
│ │de atenção agora [Ver→]  │ │
│ │bg: warning.50           │ │
│ │border-l: warning.500    │ │
│ └─────────────────────────┘ │
│                             │
│ ─ KPIs ─────────────────── │
│ ┌──────────────────────────┐│
│ │ Total Gasto   Alertas    ││
│ │ R$98.440  ·   5          ││
│ │ mono text-primary danger ││
│ └──────────────────────────┘│
│                             │
│ ─ Contas ──── [Filtrar ▾] ─ │
│                             │
│ ┌──────────────────────────┐│
│ │ Nike BR  [M]       82%  ││
│ │ ████████░░ warning      ││
│ │ R$41k de R$50k    [→]   ││
│ └──────────────────────────┘│
│                             │
│ ┌──────────────────────────┐│
│ │ Loja XYZ  [M]     ⚠️err ││
│ │ ─────────────────────── ││
│ │ Token expirado  [Recon.]││
│ └──────────────────────────┘│
│                             │
│ ┌──────────────────────────┐│
│ │ Startup ABC [M]    61%  ││
│ │ ██████░░░░ normal       ││
│ │ R$9.1k de R$15k   [→]  ││
│ └──────────────────────────┘│
│                             │
│ ── Última sync: 8min [↻] ── │
│                             │
├─────────────────────────────┤
│ BOTTOM NAV (h: 64px)        │
│ [🏠]  [📊]  [📄]  [⚡]    │
│ Home  Monit  Rel. Camps.    │
│  ●                          │
└─────────────────────────────┘
```

**Bottom Nav — ícones e labels:**
| Ícone | Label | Rota |
|---|---|---|
| LayoutDashboard | Início | / |
| TrendingUp | Monitor | /monitor |
| FileText | Relatórios | /reports |
| Megaphone | Campanhas | /campaigns |

**Comportamento do Banner de Alerta:**
- Exibido apenas se há alertas não reconhecidos
- Descartável com swipe ou botão X
- `warning` se alertas de atenção, `danger` se alertas críticos

**Cards de conta (mobile):**
- Altura mínima 72px, touch target de 44px nos botões inline
- Tap no card: expande para mostrar detalhes (saldo, projeção, ações)
- Tap em [→]: navega para detalhe da conta

---

## 4. Biblioteca de Componentes

### 4.1 Botões

```
Variantes primárias:

[   Primário   ]    bg: brand.500, text: white, h: 36px
                    hover: brand.600, active: brand.700
                    rounded-md, px: 16px, font: sm medium

[   Secundário  ]   bg: white, text: zinc.800, border: zinc.200
                    hover: bg: zinc.50, active: bg: zinc.100

[   Destrutivo  ]   bg: danger.500, text: white
                    hover: danger.600

[   Ghost       ]   bg: transparent, text: zinc.600
                    hover: bg: zinc.100, text: zinc.800

[   Link        ]   bg: transparent, text: brand.600, underline
                    hover: brand.700

Tamanhos:
  sm:  h: 28px, px: 10px, text: xs
  md:  h: 36px, px: 16px, text: sm  ← padrão
  lg:  h: 44px, px: 20px, text: base

Estados:
  :focus → ring: ring-brand (0 0 0 3px rgba(99,102,241,0.15))
  :disabled → opacity: 0.5, cursor: not-allowed
  :loading → spinner (16px) + texto opaco

Com ícone:
  [→ Próximo]   ícone à direita, gap: 8px
  [← Voltar]    ícone à esquerda, gap: 8px
  [🔄]          ícone-only button, rounded: full, tooltip obrigatório
```

### 4.2 Inputs e Forms

```
Input padrão:
┌──────────────────────────────────┐
│ Label                 Opcional   │
│ ┌────────────────────────────┐   │
│ │ Placeholder text...        │   │
│ └────────────────────────────┘   │
│ Mensagem de erro ou hint         │
└──────────────────────────────────┘

Estados:
  default:  border: zinc.200, bg: white
  hover:    border: zinc.300
  focus:    border: brand.500, ring: ring-brand
  error:    border: danger.500, ring: ring-danger
  disabled: bg: zinc.100, text: zinc.400, cursor: not-allowed
  readonly: bg: zinc.50

Variantes:
  text, email, password (com toggle show/hide)
  number (alinhamento: right, font: mono)
  textarea (resize: vertical, min-h: 80px)

Select:
┌──────────────────────┐
│ Opção selecionada [▾]│
└──────────────────────┘

Padrão: shadcn/ui Select + Radix primitives
```

### 4.3 Badges de Status

```
Badges de estado de conta/campanha:

● Ativo     bg: success.100, text: success.700, border: success.200
● Pausado   bg: zinc.100,    text: zinc.600,    border: zinc.200
⚠ Atenção  bg: warning.100, text: warning.700, border: warning.200
✗ Crítico  bg: danger.100,  text: danger.700,  border: danger.200
✗ Erro     bg: danger.100,  text: danger.700,  border: danger.200
○ Inativo  bg: zinc.100,    text: zinc.400,    border: zinc.200
[Arquivado] bg: zinc.50,     text: zinc.400,    border: zinc.100

Badges de status de relatório:

  Rascunho      bg: zinc.100,    text: zinc.600
  Em revisão    bg: warning.100, text: warning.700
  Publicado     bg: success.100, text: success.700
  Rejeitado     bg: danger.100,  text: danger.700

Tamanhos:
  sm: text: 2xs, px: 6px, py: 1px, rounded: xs   ← em tabelas
  md: text: xs,  px: 8px, py: 2px, rounded: sm   ← padrão
  lg: text: sm,  px: 12px, py: 4px               ← destaque

Ponto de presença:
  ● (dot) de 6x6px na cor semântica antes do texto
  Fonte: medium, letter-spacing: wide
```

### 4.4 Cards

```
Card padrão:
┌────────────────────────────────────────┐
│  Título do Card           [Ação]       │ ← header: px 20px, py 16px
│  Subtítulo opcional                    │   border-bottom: zinc.100
├────────────────────────────────────────┤
│                                        │ ← body: padding 20px
│  Conteúdo                              │
│                                        │
└────────────────────────────────────────┘
bg: white, border: zinc.200, rounded-lg, shadow-sm

Card de KPI (metric card):
┌────────────────────────┐
│ Label      [ícone]     │ label: text xs, zinc.500, uppercase
│                        │
│ 47.320                 │ value: text 3xl, mono, zinc.900
│ R$           ↑ +12%    │ prefix: sm / suffix trend: success.600
│ vs mês ant             │ compare: text xs, zinc.400
└────────────────────────┘
padding: 20px, min-w: 180px

Card de alerta inline:
┌────────────────────────────────────────┐
│ ⚠️ Nike BR atingiu 82% do orçamento   │
│ Agência Alpha · há 2h         [Ver →] │
│ bg: warning.50, border-l: 3px warning │
└────────────────────────────────────────┘
```

### 4.5 Tabelas

```
Tabela padrão:

┌─────────────────────────────────────────────────┐
│  Filtros (opcionais acima da tabela)             │
├───────────┬─────────────┬──────────┬────────────┤
│ COL A     │ COL B       │ COL C    │ AÇÕES      │  ← header
│ text: xs  │ uppercase   │ text:zinc│ border-b:  │
│ zinc.500  │ tracking:   │ .400     │ zinc.200   │
├───────────┼─────────────┼──────────┼────────────┤
│ Valor     │ Valor       │ Valor    │ [Ação][⋮] │  ← row
│ text: sm  │             │          │ opacity:0  │
│ zinc.800  │             │          │ hover:1    │
├───────────┼─────────────┼──────────┼────────────┤
│ Valor     │ Valor       │ Valor    │            │
└───────────┴─────────────┴──────────┴────────────┘

Comportamentos:
  - Row hover: bg: zinc.50
  - Ações aparecem no hover da linha (opacity: 0 → 1)
  - Sem zebra striping
  - Colunas de valor numérico: text-align: right, font: mono
  - Colunas de status: badge component
  - Sorting: seta ↑↓ no header da coluna, click alterna

Tabela vazia (empty state):
┌─────────────────────────────────────────────────┐
│                                                 │
│         [ícone 32px zinc.300]                   │
│         Nenhum resultado encontrado             │
│         text: sm zinc.500                       │
│         [Limpar filtros] text-brand             │
│                                                 │
└─────────────────────────────────────────────────┘
```

### 4.6 Progress Bar de Verba

```
Componente BudgetBar:

Label + percentual
[████████░░░░] 
 spend ▲  balance ▲  budget (total width)

Cores por threshold (ver tokens.yaml budget-status):
  0–60%:  bg-bar: success.500
  61–75%: bg-bar: success.500 (ainda ok)
  76–85%: bg-bar: warning.500
  86–95%: bg-bar: danger.500
  >95%:   bg-bar: danger.700 (pulsing animation)
  Paused: bg-bar: zinc.300

Altura:
  sm: 4px (em tabelas)
  md: 6px (padrão)
  lg: 8px (cards de destaque)

Props:
  spent: number
  budget: number
  size: 'sm' | 'md' | 'lg'
  showLabel: boolean
  showValues: boolean  (mostra R$ abaixo)
```

### 4.7 Modais e Dialogs

```
Dialog de confirmação:

┌────────────────────────────────────────┐
│ Título da ação                    [×]  │ ← header: border-b zinc.100
├────────────────────────────────────────┤
│                                        │
│ Descrição da consequência da ação.     │ ← body
│ Irreversível ou com impacto deve ser   │
│ explicitada aqui.                      │
│                                        │
├────────────────────────────────────────┤
│              [Cancelar] [Confirmar]    │ ← footer: border-t zinc.100
└────────────────────────────────────────┘
w: 400px, rounded-xl, shadow-xl
Overlay: rgba(0,0,0,0.4) blur-sm

Confirmação destrutiva:
  [Cancelar] outline  +  [Excluir / Rejeitar] danger button

Dialog de formulário (criar workspace, criar cliente):
  Segue mesmo shell, body com FormFields
  Footer: [Cancelar] + [Criar / Salvar] brand button
```

### 4.8 Toast Notifications

```
Posição: bottom-right (desktop), bottom-center (mobile)
Stack: até 3 simultâneos
Z-index: 500

Toast de sucesso:
┌──────────────────────────────────┐
│ ● Campanha publicada com sucesso │ [×]
│   Nike - Conversão Julho 2026    │
│ bg: zinc.900, text: white, rounded-lg │
└──────────────────────────────────┘

Toast de erro:
┌──────────────────────────────────┐
│ ✗ Falha ao publicar campanha     │ [×]
│   Token expirado. [Reconectar→]  │
│ bg: danger.50, border: danger.200 │
└──────────────────────────────────┘

Toast de alerta:
┌──────────────────────────────────┐
│ ⚠ Nike BR atingiu 82%            │ [×]
│   Orçamento mensal crítico       │
│ bg: warning.50, border: warning.200 │
└──────────────────────────────────┘

Duração: sucesso 3s, info 4s, erro persiste até dismiss
Ação inline (opcional): link underline dentro do toast
```

### 4.9 Empty States

```
Padrão para listas/tabelas vazias:

              [ícone Lucide 40px zinc.300]
              Título descritivo
              text: base zinc.500 text-center

              Descrição curta e orientativa.
              text: sm zinc.400 text-center max-w: 300px

              [CTA action button]
              brand button md

Exemplos por contexto:
- Nenhum workspace → "Crie seu primeiro workspace para começar"
- Nenhum cliente → "Nenhum cliente cadastrado neste workspace"
- Nenhum alerta → "Tudo certo por aqui · Nenhum alerta ativo"
                   (sucesso: usar success.500 icon, sem CTA)
- Nenhuma campanha → "Crie a primeira campanha para este cliente"
```

### 4.10 Loading States

```
Skeleton para cards KPI:
┌────────────────────────┐
│ ████ ████████          │  ← shimmer animation
│                        │  bg: zinc.100 → zinc.200 → zinc.100
│ ████████████           │  animation: 1.5s linear infinite
│ ████                   │
└────────────────────────┘

Skeleton para linhas de tabela:
│ ████████    ██████████    ████    ██     │
│ ████████    ██████████    ████    ██     │
│ ████████    ██████████    ████    ██     │

Spinner inline (em botões):
  width: 16px, height: 16px
  border: 2px solid currentColor
  border-top: transparent
  animation: spin 0.6s linear infinite

Loading de página completa (inicial):
  Só exibir se > 300ms. Logo + spinner centralizado.
  Nunca usar loading spinner em Server Components — usar skeleton.
```

---

## 5. Especificações de Comportamento e Acessibilidade

### 5.1 Focus Management

- Todos os elementos interativos são alcançáveis por teclado
- Focus ring visível: `ring-brand` (3px indigo translúcido)
- Modais trapam o foco quando abertos (`focus-trap`)
- Ao fechar modal, foco retorna ao elemento que o abriu
- Skip link: `<a class="sr-only focus:not-sr-only">Ir para conteúdo</a>` no topo

### 5.2 Responsividade

| Breakpoint | Comportamento |
|---|---|
| `< 768px` (mobile) | Bottom nav, sidebar oculta, cards empilhados, fonte base 15px |
| `768–1023px` (tablet) | Sidebar colapsada (64px ícones), conteúdo em duas colunas |
| `≥ 1024px` (desktop) | Sidebar completa (240px), tabelas completas, painéis laterais |

### 5.3 Animações

- Transições de rota: fade + slide sutil (150ms)
- Modal: escala de 0.95→1 + fade (150ms ease)
- Toast: slide da direita (200ms spring)
- Loading skeleton: shimmer (1.5s linear loop)
- Expandir linha de tabela: altura de 0→auto (200ms ease)
- Evitar animações desnecessárias. `prefers-reduced-motion: reduce` desativa todas.

### 5.4 Tipografia de Números

Valores monetários e métricas numéricas sempre em `font-mono`:
- `R$ 47.320,00` — usar `Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'})`
- Percentuais: `82%` — sem casas decimais, exceto quando < 1%
- Grandes números: `2.1M` com abreviação acima de 1M
- Datas: `08/06/2026` (curto) ou `8 de junho de 2026` (relatório do cliente)

### 5.5 Cores e Contraste

Todos os pares de texto/fundo respeitam WCAG AA (4.5:1 para texto normal, 3:1 para texto grande):
- `zinc.900` sobre `white`: 18:1 ✓
- `brand.600` sobre `white`: 4.7:1 ✓
- `white` sobre `brand.500`: 3.1:1 (apenas para texto ≥ 18px ou bold) ⚠
- `white` sobre `brand.600`: 5.1:1 ✓ ← usar brand.600 em botões primários
- `success.700` sobre `success.50`: 5.2:1 ✓
- `warning.700` sobre `warning.50`: 4.8:1 ✓
- `danger.700` sobre `danger.50`: 5.4:1 ✓

---

## 6. Padrões de Identidade Visual

### 6.1 Logo

```
Mark + Wordmark horizontal:

  ●── ADVEZO
  ↑
  Círculo com seta orbital (SVG, 20×20px)
  Cor: brand.500 (#6366F1)
  
  Wordmark: "ADVEZO" em Inter SemiBold
  Letter-spacing: 0.05em (wider)
  Cor: zinc.900 (light) ou white (dark/sidebar)
```

**Variações:**
- `logo-full`: mark + wordmark (sidebar aberta, login)
- `logo-mark`: só o círculo (sidebar colapsada, favicon)
- `logo-client`: mark + wordmark + nome do workspace abaixo (painel do cliente)

### 6.2 Ícones

Biblioteca: `lucide-react`. Tamanho padrão `16px` (strokeWidth: 1.5). Nunca filled icons — sempre stroke.

Ícones-chave do sistema:
```
LayoutDashboard  → Dashboard
Building2        → Workspace / Agência
Users            → Clientes
TrendingUp       → Monitor de Verbas
FileText         → Relatórios
Megaphone        → Campanhas
Sparkles         → Análise IA
Bell             → Notificações
Settings         → Configurações
AlertTriangle    → Alerta / Warning
CheckCircle      → Sucesso / Aprovado
XCircle          → Erro / Rejeitado
RefreshCw        → Sincronizar
Link             → Conectar conta
Upload           → Upload de criativo
```

### 6.3 Exemplos de Uso da Paleta

```
Hierarquia de backgrounds (página normal):
  Body (zinc.50)
    └── Card (white)
          └── Seção interna muted (zinc.50)
                └── Input (white)

Hierarquia de backgrounds (sidebar):
  Sidebar (white)
    └── Nav group label (zinc.400)
    └── Nav item (zinc.700)
    └── Nav item ativo (brand.50 + brand.600)
    └── Nav item hover (zinc.50 + zinc.800)

Hierarquia de texto:
  Página (zinc.900 → zinc.600 → zinc.400)
  [Título da Seção]     zinc.900, semibold
  [Subtítulo]           zinc.600, regular
  [Label de campo]      zinc.500, medium, xs
  [Placeholder]         zinc.400, regular
  [Timestamp/meta]      zinc.400, regular, xs
```

---

## 7. Checklist de Implementação por Tela

| Tela | Componentes-chave | Estados a implementar |
|---|---|---|
| Login | Form, Input, Button, Toast | loading, error (invalid), success |
| Dashboard SA | KPICard, DataTable, AlertList | loading (skeleton), empty (sem workspaces) |
| Dashboard Owner | KPICard, ClientGrid, BudgetBar | loading, empty (sem clientes) |
| Monitor | FilterBar, BudgetTable, BudgetBar | loading, empty, error (sem sync) |
| Relatório Gestor | ReportHeader, ApprovalPanel, MetricCards, Charts | loading, pending-approval, approved |
| Relatório Cliente | ClientHeader, MetricCards, Charts | loading, empty (sem relatórios publicados) |
| Criação Campanha | StepIndicator, FormSteps, DropZone, CreativeGallery | loading (publicando), error (API), success |
| Mobile Dashboard | AlertBanner, BudgetCardMobile, BottomNav | loading (skeleton), alert-active |
