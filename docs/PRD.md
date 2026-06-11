# PRD — Advezo
**Versão:** 1.0  
**Data:** 2026-06-08  
**Status:** Rascunho  
**Stack:** Next.js 15 · Supabase · Vercel

---

## 1. Visão do Produto

Advezo é uma plataforma SaaS de gestão de tráfego pago voltada para gestores independentes que atendem múltiplos clientes e agências parceiras. O produto fecha o ciclo completo da gestão de mídia: monitoramento de verbas, análise de performance, relatórios automatizados, sugestões de IA e publicação de campanhas — tudo em um único lugar, com isolamento total entre tenants.

**Problema central:** Gestores que atendem 10–30 clientes (diretamente e via agências) não têm uma plataforma unificada que controle acessos por cliente/agência, monitore verbas em tempo real, automatize relatórios e ainda permita publicar campanhas sem sair da ferramenta.

**Solução:** Workspace multi-tenant com três níveis de acesso, integrações nativas com Meta Ads e Google Ads, fluxo de aprovação de relatórios, análise de IA e publicação direta via API.

---

## 2. Personas

| Persona | Descrição | Objetivo Principal |
|---|---|---|
| **Super Admin (Gestor)** | Gestor de tráfego independente. Único usuário com visão total. | Controlar todos os workspaces, clientes e dados a partir de uma interface centralizada. |
| **Owner (Dono de agência)** | Parceiro comercial do gestor. Sabe que a plataforma existe. | Monitorar o desempenho dos clientes do próprio workspace sem acessar outros. |
| **Client (Cliente final)** | Anunciante atendido. Pode ter pouco conhecimento técnico. | Visualizar relatórios aprovados dos seus anúncios com acesso simples e seguro. |

---

## 3. Estrutura de Workspaces

```
Super Admin
├── Workspace Próprio (clientes diretos — privado)
│   ├── Cliente A
│   ├── Cliente B
│   └── Cliente C
├── Workspace Agência Alpha
│   ├── Cliente D
│   └── Cliente E
└── Workspace Agência Beta
    └── Cliente F
```

- Cada workspace é um tenant isolado via RLS no Supabase.
- O Super Admin vê e acessa todos.
- O Owner vê apenas o próprio workspace.
- O Client vê apenas os próprios relatórios dentro do workspace.

---

## 4. Requisitos Funcionais

### 4.1 Autenticação e Workspaces

**RF-01** O sistema deve suportar login via email/senha e Google OAuth.  
**RF-02** O sistema deve redirecionar o usuário automaticamente após login com base no seu nível de acesso (Super Admin → painel global; Owner → workspace da agência; Client → painel de relatórios).  
**RF-03** O Super Admin deve poder criar, editar, arquivar e restaurar workspaces.  
**RF-04** Cada workspace deve ter nome, status (ativo/arquivado), Owner associado e data de criação.  
**RF-05** O sistema deve garantir que nenhum workspace acesse dados de outro — nem via interface, nem via API.  
**RF-06** Sessões devem expirar após período configurável e requerer reautenticação.  
**RF-07** O sistema deve suportar recuperação de senha via email.

### 4.2 Gestão de Clientes

**RF-08** O Super Admin e o Owner devem poder cadastrar, editar e arquivar clientes dentro de um workspace.  
**RF-09** Cada cliente deve ter: nome, status, plataformas vinculadas (Meta/Google), e credencial de acesso opcional.  
**RF-10** Cada cliente pode ter login próprio (email/senha) para acesso ao Painel do Cliente.  
**RF-11** Um cliente não deve visualizar dados de outros clientes, mesmo dentro do mesmo workspace.  
**RF-12** O sistema deve suportar vinculação de múltiplas contas de ads por cliente (ex.: duas contas Meta Ads + uma conta Google Ads).

### 4.3 Integração com APIs de Ads

**RF-13** O sistema deve suportar autenticação OAuth 2.0 por conta do cliente para Meta Ads e Google Ads.  
**RF-14** Cada cliente conecta suas próprias contas de ads; o token de acesso é armazenado criptografado por cliente.  
**RF-15** O sistema deve ler dados de: contas, campanhas, conjuntos de anúncios, anúncios, gastos diários, orçamentos e status.  
**RF-16** O sistema deve escrever nas plataformas para: criação de campanhas, conjuntos e anúncios; atualização de status e orçamentos.  
**RF-17** O sistema deve tratar e exibir erros de integração (token expirado, quota excedida, permissão negada) de forma clara.  
**RF-18** Tokens de acesso e refresh devem ser renovados automaticamente quando possível.

### 4.4 Monitor de Verbas e Contas

**RF-19** O painel de monitor deve exibir, para cada conta de ads de cada cliente do workspace: gasto atual, saldo restante e projeção de consumo até o fim do período.  
**RF-20** O sistema deve identificar e sinalizar contas pausadas, inativas ou com saldo zerado.  
**RF-21** O gestor deve poder configurar alertas de verba por conta (ex.: alerta quando atingir 80% do orçamento mensal).  
**RF-22** Alertas devem ser entregues via notificação in-app e email.  
**RF-23** O painel deve suportar filtros por: workspace (somente Super Admin), cliente, plataforma (Meta/Google) e período.  
**RF-24** Os dados do monitor devem ser atualizados com frequência configurável (mínimo: uma vez por hora).

### 4.5 Relatórios

**RF-25** O sistema deve gerar relatórios automaticamente por período: semanal, mensal e personalizado (datas livres).  
**RF-26** Cada relatório consolida dados de Meta Ads e Google Ads do cliente em um único documento.  
**RF-27** Os relatórios devem incluir: métricas de gasto, impressões, cliques, CTR, CPC, conversões (quando disponível) e comparativo com período anterior.  
**RF-28** O gestor deve revisar e aprovar o relatório antes que o cliente possa visualizá-lo (fluxo de aprovação).  
**RF-29** O cliente acessa apenas os relatórios aprovados para ele, com login próprio.  
**RF-30** O sistema deve suportar exportação de relatórios em PDF com identidade visual configurável (logo do workspace).  
**RF-31** O gestor deve poder adicionar comentários ou anotações ao relatório antes de aprovar.

### 4.6 Análise de Campanhas com IA

**RF-32** O sistema deve ler dados de campanhas ativas e pausadas e gerar um resumo de performance por campanha.  
**RF-33** A IA deve gerar sugestões de otimização contextualizadas pelo objetivo da campanha (conversão, leads, tráfego, awareness).  
**RF-34** As sugestões devem indicar o que pausar, escalar ou testar com base nos dados de performance.  
**RF-35** A análise de IA deve ser acessível por conta e por campanha individual.  
**RF-36** O gestor pode marcar sugestões como "aplicadas", "descartadas" ou "em análise".  
**RF-37** O histórico de análises deve ser persistido por cliente e por campanha.

### 4.7 Criação de Estrutura de Campanhas

**RF-38** O gestor deve poder montar campanhas diretamente no sistema: nome, objetivo, orçamento, segmentação, período e tipo de veiculação.  
**RF-39** O sistema deve suportar upload de criativos externos (imagens e vídeos) para vinculação aos anúncios.  
**RF-40** Após configuração e revisão, o gestor deve poder publicar a campanha diretamente na conta do cliente via API (Meta e Google).  
**RF-41** O sistema deve exibir o status da publicação (processando, publicado, erro) e o erro detalhado quando houver falha.  
**RF-42** O histórico de campanhas criadas pelo sistema deve ser acessível por cliente, com data, status e link para a plataforma de origem.

### 4.8 Painel do Cliente

**RF-43** O cliente deve ter uma área separada, acessível com login próprio, visualmente distinta do painel do gestor.  
**RF-44** O painel do cliente deve exibir apenas os relatórios aprovados para ele.  
**RF-45** O painel do cliente não deve exibir configurações, outros clientes, nem acesso a módulos operacionais.  
**RF-46** O cliente deve poder baixar os relatórios em PDF diretamente do painel.

### 4.9 Mobile

**RF-47** Todos os módulos devem ser acessíveis via browser mobile com layout responsivo (breakpoints para 375px, 768px e 1280px+).  
**RF-48** O dashboard de monitoramento e os alertas devem ter UX otimizada para telas pequenas (cards empilhados, ações de toque, navegação por bottom tab).  
**RF-49** O upload de criativos deve funcionar via mobile (câmera ou galeria).  
**RF-50** A experiência de relatórios no painel do cliente deve ser leitura-first no mobile.

---

## 5. Requisitos Não-Funcionais

### 5.1 Segurança e Isolamento

**RNF-01** Row Level Security (RLS) ativo em todas as tabelas que contêm dados sensíveis no Supabase.  
**RNF-02** Cada query de dados deve ser escopada ao workspace do usuário autenticado — sem exceções.  
**RNF-03** API keys de Meta Ads e Google Ads armazenadas com criptografia AES-256 (ou equivalente via Vault do Supabase).  
**RNF-04** Tokens OAuth de clientes nunca expostos via API pública ou logs.  
**RNF-05** Sessões com expiração configurável; padrão de 24h para gestores e 8h para clientes.  
**RNF-06** Todas as rotas da API devem validar o JWT do Supabase e o workspace_id antes de retornar dados.

### 5.2 Performance

**RNF-07** Tempo de carregamento inicial do dashboard < 2s em conexão 4G.  
**RNF-08** Suporte a 30+ workspaces simultâneos sem degradação de performance.  
**RNF-09** Geração de relatório PDF < 10s para períodos de até 90 dias.  
**RNF-10** Sincronização de dados com Meta/Google Ads executada via background jobs (não bloqueante para o usuário).

### 5.3 Escalabilidade

**RNF-11** Arquitetura multi-tenant que suporte crescimento sem refatoração estrutural (adição de novos workspaces e clientes sem mudança de schema).  
**RNF-12** Background jobs de sincronização devem ser queue-based para evitar sobrecarga em picos.  
**RNF-13** Sistema preparado para adicionar novas plataformas de ads (TikTok, Pinterest etc.) na v2 sem reescrever a camada de integração.

### 5.4 Disponibilidade e Confiabilidade

**RNF-14** Uptime alvo: 99.5% (excluindo janelas de manutenção comunicadas).  
**RNF-15** Falhas de integração com APIs externas não devem derrubar o sistema — degradação graciosa com mensagem de erro clara.  
**RNF-16** Logs estruturados para todas as operações críticas (criação de campanhas, aprovação de relatórios, autenticação).

### 5.5 Compliance e Privacidade

**RNF-17** Dados de clientes não podem ser acessados ou processados fora do contexto do workspace ao qual pertencem.  
**RNF-18** A plataforma deve manter histórico de ações críticas (audit trail) para o Super Admin.

---

## 6. Fora do Escopo (v1)

- Criação de criativos (imagens e vídeos) — o gestor traz prontos
- Integração com TikTok Ads, Pinterest Ads, LinkedIn Ads ou outros
- App nativo iOS/Android — responsivo web é suficiente
- Módulo financeiro de cobrança (faturamento, notas fiscais, assinaturas)
- White-label completo (cada agência com domínio próprio)

---

## 7. Dependências Externas

| Dependência | Finalidade | Risco |
|---|---|---|
| Meta Marketing API | Leitura e escrita em contas de ads | Rate limits, mudanças de API v versioning |
| Google Ads API | Leitura e escrita em contas de ads | OAuth complexo, quotas diárias |
| Supabase | Banco, Auth, Storage, RLS | Vendor lock-in aceitável dado o ganho de velocidade |
| Vercel | Deploy, Edge Functions, Cron Jobs | Custo escala com uso |
| Provedor de IA | Análise de campanhas e sugestões | Latência e custo por token |

---

## 8. Métricas de Sucesso (v1)

| Métrica | Meta |
|---|---|
| Workspaces ativos em 90 dias | ≥ 5 |
| Tempo médio de geração de relatório | < 10s |
| Taxa de relatórios aprovados sem reenvio | > 80% |
| Uptime mensal | ≥ 99.5% |
| NPS dos gestores (90 dias) | ≥ 40 |
