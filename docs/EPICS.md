# Epics & Stories — Advezo v1
**Versão:** 1.0  
**Data:** 2026-06-08

> Cada épico corresponde a um módulo do PRD. Stories seguem o formato: **Como [persona], quero [ação], para [valor].**  
> Estimativas em pontos (Fibonacci). AC = Acceptance Criteria.

---

## Épico 1 — Autenticação e Workspaces
**Objetivo:** Garantir que cada tipo de usuário acesse apenas o que lhe pertence, com login seguro e gestão de workspaces centralizada.

### Stories

**E1-S1 — Login com email/senha**  
Como qualquer usuário, quero fazer login com email e senha, para acessar a plataforma de forma segura.  
**Pontos:** 3  
**AC:**
- Formulário com validação client-side (email válido, senha mínima 8 chars)
- Erro claro em caso de credenciais inválidas (sem revelar qual campo está errado)
- Redirecionamento automático para a área correta conforme nível de acesso
- Bloqueio após 5 tentativas falhas consecutivas (com cooldown de 15 min)

---

**E1-S2 — Login com Google OAuth**  
Como qualquer usuário, quero fazer login com minha conta Google, para não precisar criar mais uma senha.  
**Pontos:** 3  
**AC:**
- Botão "Entrar com Google" na tela de login
- Supabase Auth com provider Google configurado
- Mesmo fluxo de redirecionamento pós-login que o email/senha
- Conta criada automaticamente no primeiro acesso via Google

---

**E1-S3 — Redirecionamento pós-login por nível de acesso**  
Como sistema, quero redirecionar o usuário para a área correta após login, para que cada persona chegue diretamente ao seu contexto.  
**Pontos:** 2  
**AC:**
- Super Admin → `/dashboard` (visão global)
- Owner → `/workspace/[id]` (workspace da agência)
- Client → `/client/reports` (painel de relatórios)
- Tentativa de acessar rota não autorizada retorna 403 e redireciona

---

**E1-S4 — Recuperação de senha**  
Como usuário, quero redefinir minha senha por email, para recuperar acesso sem depender do administrador.  
**Pontos:** 2  
**AC:**
- Link "Esqueci minha senha" na tela de login
- Email enviado com link de redefinição (válido por 1h)
- Link expirado exibe mensagem clara e opção de reenviar
- Após redefinição, sessão atual é invalidada

---

**E1-S5 — Criação de workspace pelo Super Admin**  
Como Super Admin, quero criar workspaces para agências parceiras, para isolar os dados de cada uma.  
**Pontos:** 5  
**AC:**
- Formulário: nome, Owner (email do usuário que será Owner), status (ativo)
- Owner recebe convite por email para configurar senha
- Workspace aparece imediatamente na listagem do Super Admin
- Dados do novo workspace são totalmente isolados por RLS

---

**E1-S6 — Edição e arquivamento de workspace**  
Como Super Admin, quero editar e arquivar workspaces, para manter a lista organizada sem perder histórico.  
**Pontos:** 3  
**AC:**
- Super Admin pode editar nome e Owner de qualquer workspace
- Arquivamento não deleta dados — apenas remove da visão ativa
- Workspace arquivado pode ser restaurado
- Owner de workspace arquivado não consegue mais fazer login

---

**E1-S7 — Isolamento total por workspace (RLS)**  
Como sistema, quero que o RLS do Supabase escopie todas as queries ao workspace do usuário, para que nenhum dado vaze entre tenants.  
**Pontos:** 8  
**AC:**
- Políticas RLS criadas para todas as tabelas com dados de clientes/campanhas/relatórios
- Testes automatizados que tentam acessar dados de outro workspace e falham
- API routes validam `workspace_id` do JWT antes de qualquer query
- Nenhuma rota retorna dados de workspaces distintos do usuário autenticado

---

## Épico 2 — Gestão de Clientes
**Objetivo:** Permitir o cadastro e gerenciamento de clientes dentro de cada workspace, com contas vinculadas e acesso isolado.

### Stories

**E2-S1 — Cadastro de cliente no workspace**  
Como Super Admin ou Owner, quero cadastrar clientes no meu workspace, para organizar os atendimentos.  
**Pontos:** 3  
**AC:**
- Campos: nome, email de contato, status (ativo/inativo), plataformas (Meta/Google/ambas)
- Cliente aparece apenas no workspace onde foi cadastrado
- Validação: email único por workspace
- Cadastro refletido imediatamente na listagem

---

**E2-S2 — Edição e arquivamento de cliente**  
Como Super Admin ou Owner, quero editar e arquivar clientes, para manter o workspace atualizado.  
**Pontos:** 2  
**AC:**
- Todos os campos editáveis exceto ID interno
- Arquivamento oculta o cliente da listagem ativa sem deletar dados
- Cliente arquivado pode ser restaurado
- Histórico de relatórios e campanhas preservado após arquivamento

---

**E2-S3 — Criação de login para cliente**  
Como Super Admin ou Owner, quero criar credenciais de acesso para um cliente, para que ele possa ver os próprios relatórios.  
**Pontos:** 3  
**AC:**
- Botão "Convidar cliente" envia email com link de primeiro acesso
- Cliente define própria senha no primeiro acesso
- Login do cliente dá acesso apenas ao Painel do Cliente (E8)
- Um cliente não acessa dados de outro cliente, mesmo no mesmo workspace

---

**E2-S4 — Vinculação de contas de ads ao cliente**  
Como Super Admin ou Owner, quero vincular contas Meta Ads e Google Ads a um cliente, para que os dados fiquem organizados por atendimento.  
**Pontos:** 5  
**AC:**
- Um cliente pode ter múltiplas contas por plataforma
- Vinculação via OAuth: fluxo de autorização do cliente (ver Épico 3)
- Conta desvinculada para de sincronizar dados mas mantém histórico
- Listagem de contas vinculadas exibe status de conexão (ativa/expirada/erro)

---

## Épico 3 — Integração com APIs de Ads
**Objetivo:** Conectar contas reais de Meta Ads e Google Ads para leitura e escrita de dados.

### Stories

**E3-S1 — Conexão de conta Meta Ads via OAuth**  
Como gestor, quero conectar a conta Meta Ads de um cliente ao sistema, para sincronizar dados de campanhas.  
**Pontos:** 8  
**AC:**
- Botão "Conectar Meta Ads" inicia fluxo OAuth 2.0 do Meta
- Após autorização, access token e refresh token armazenados criptografados (por cliente)
- Token nunca exposto em logs ou respostas de API
- Status da conexão exibido na listagem de contas do cliente
- Reconexão disponível quando token expirar

---

**E3-S2 — Conexão de conta Google Ads via OAuth**  
Como gestor, quero conectar a conta Google Ads de um cliente, para sincronizar dados e publicar campanhas.  
**Pontos:** 8  
**AC:**
- Fluxo OAuth 2.0 do Google com escopos de ads (leitura + escrita)
- Token armazenado criptografado por cliente
- Renovação automática via refresh token
- Erros de quota ou permissão exibidos claramente ao gestor

---

**E3-S3 — Sincronização de dados de campanhas (leitura)**  
Como sistema, quero sincronizar periodicamente dados de campanhas das contas conectadas, para manter o dashboard atualizado.  
**Pontos:** 13  
**AC:**
- Job de sincronização agendado (mínimo 1x/hora via Vercel Cron)
- Dados sincronizados: contas, campanhas, conjuntos, anúncios, gastos diários, orçamentos, status
- Falha em uma conta não bloqueia sync das demais
- Última sincronização exibida no dashboard
- Dados brutos armazenados no Supabase, com timestamp de origem

---

**E3-S4 — Tratamento de erros de integração**  
Como gestor, quero ver erros de integração de forma clara, para saber qual conta precisa de atenção.  
**Pontos:** 3  
**AC:**
- Tipos de erro identificados: token expirado, quota excedida, conta suspensa, permissão negada
- Cada erro exibe mensagem compreensível (não o raw error da API)
- Ação sugerida para cada tipo de erro (ex.: "Reconectar conta")
- Erros persistidos e visíveis no histórico da conta

---

## Épico 4 — Monitor de Verbas e Contas
**Objetivo:** Dashboard consolidado com visão de gastos, projeções e alertas para todas as contas do workspace.

### Stories

**E4-S1 — Dashboard de monitor de verbas**  
Como gestor, quero ver um painel com o gasto atual, saldo restante e projeção de consumo de cada conta, para antecipar problemas de orçamento.  
**Pontos:** 8  
**AC:**
- Exibe: gasto do período atual, orçamento total, saldo restante, projeção até fim do período
- Projeção calculada com base no ritmo de gasto dos últimos 7 dias
- Visual com indicadores de cor (verde/amarelo/vermelho) por nível de consumo
- Dados atualizados conforme última sincronização (com timestamp visível)

---

**E4-S2 — Identificação de contas pausadas ou inativas**  
Como gestor, quero que o sistema sinalize contas sem gasto ou com status pausado, para não perder atendimentos críticos.  
**Pontos:** 5  
**AC:**
- Contas sem gasto nos últimos 2 dias marcadas como "inativas"
- Contas com status "paused" na plataforma de origem exibidas com badge
- Filtro rápido: "Mostrar apenas inativas/pausadas"
- Notificação diária se houver contas inativas não investigadas

---

**E4-S3 — Configuração de alertas de verba**  
Como gestor, quero configurar alertas por conta quando o gasto atingir um percentual do orçamento, para agir antes que a verba acabe.  
**Pontos:** 5  
**AC:**
- Threshold configurável por conta: 50%, 70%, 80%, 90% (ou valor personalizado)
- Alerta entregue in-app e via email
- Cada alerta disparado apenas uma vez por threshold por período
- Gestor pode silenciar alertas por conta por período definido

---

**E4-S4 — Filtros do monitor**  
Como gestor, quero filtrar o monitor por workspace, cliente, plataforma e período, para focar no contexto relevante.  
**Pontos:** 3  
**AC:**
- Filtro de workspace visível apenas para Super Admin
- Filtros de cliente, plataforma (Meta/Google/ambas) e período (mês atual, mês anterior, personalizado)
- Filtros persistidos na sessão (não resetam ao navegar)
- URL reflete os filtros ativos (shareable)

---

## Épico 5 — Relatórios
**Objetivo:** Automatizar a geração de relatórios consolidados com fluxo de aprovação antes da entrega ao cliente.

### Stories

**E5-S1 — Geração automática de relatório por período**  
Como gestor, quero gerar relatórios de um cliente por período (semanal/mensal/personalizado), para ter os dados prontos para revisão.  
**Pontos:** 8  
**AC:**
- Seleção de cliente, período (semanal, mensal, datas livres) e plataformas a incluir
- Relatório consolidado: Meta Ads + Google Ads em documento único
- Métricas incluídas: gasto, impressões, cliques, CTR, CPC, conversões (se disponível), comparativo período anterior
- Geração concluída em < 10s para períodos ≤ 90 dias

---

**E5-S2 — Fluxo de aprovação de relatório**  
Como gestor, quero revisar um relatório antes de liberar para o cliente, para garantir qualidade e contexto antes da entrega.  
**Pontos:** 5  
**AC:**
- Relatório criado sempre com status "Em revisão" (invisível para o cliente)
- Gestor pode adicionar comentários e anotações antes de aprovar
- Ação "Aprovar e liberar" muda status para "Publicado" e notifica o cliente
- Gestor pode rejeitar e regenerar o relatório se necessário
- Histórico de versões do relatório preservado

---

**E5-S3 — Acesso do cliente ao relatório aprovado**  
Como cliente, quero acessar os meus relatórios aprovados com login próprio, para acompanhar a performance dos meus anúncios.  
**Pontos:** 3  
**AC:**
- Cliente vê apenas relatórios com status "Publicado" para ele
- Interface simplificada, sem acesso a outros módulos
- Notificação por email quando novo relatório for aprovado
- Visualização funcional em mobile

---

**E5-S4 — Exportação de relatório em PDF**  
Como gestor ou cliente, quero exportar o relatório em PDF, para compartilhar fora da plataforma.  
**Pontos:** 5  
**AC:**
- PDF gerado server-side com layout fiel à visualização web
- Inclui logo do workspace (configurável)
- Geração < 10s
- Download direto no browser sem necessidade de email

---

**E5-S5 — Geração automática agendada de relatórios**  
Como gestor, quero que relatórios mensais sejam gerados automaticamente no início de cada mês, para não precisar lembrar de criá-los.  
**Pontos:** 5  
**AC:**
- Agendamento configurável por cliente: relatório mensal automático (ativo/inativo)
- Relatório criado no 1º dia do mês com dados do mês anterior
- Status inicial: "Em revisão" (aguarda aprovação manual do gestor)
- Gestor notificado por email quando relatório automático for gerado

---

## Épico 6 — Análise de Campanhas com IA
**Objetivo:** Gerar insights e sugestões de otimização baseadas nos dados de performance das campanhas.

### Stories

**E6-S1 — Resumo de performance por campanha**  
Como gestor, quero ver um resumo de performance gerado por IA para cada campanha, para ter uma visão rápida sem analisar os números brutos.  
**Pontos:** 5  
**AC:**
- Resumo gerado por campanha com: performance geral, tendência (subindo/estável/caindo), pontos de atenção
- Contexto inclui objetivo da campanha (conversão, leads, tráfego)
- Resumo gerado sob demanda (botão "Analisar") ou ao abrir a campanha
- Dados usados são os da última sincronização

---

**E6-S2 — Sugestões de otimização por campanha**  
Como gestor, quero receber sugestões do que pausar, escalar ou testar em cada campanha, para tomar decisões baseadas em dados.  
**Pontos:** 8  
**AC:**
- Sugestões categorizadas: "Pausar", "Escalar orçamento", "Testar novo criativo", "Revisar segmentação"
- Cada sugestão acompanha a justificativa baseada em dados (ex.: "CPC 40% acima da média do período")
- Gestor pode marcar sugestão como: "Aplicada", "Descartada", "Em análise"
- Histórico de sugestões e ações persistido por campanha

---

**E6-S3 — Análise por conta de ads**  
Como gestor, quero ver uma visão consolidada de análise de IA por conta de ads, para identificar padrões entre campanhas.  
**Pontos:** 5  
**AC:**
- Visão de conta: campanhas com melhor e pior performance, distribuição de gasto, eficiência geral
- IA identifica campanhas com potencial de escala vs. campanhas problemáticas
- Análise disponível para Meta e Google separadamente ou consolidada

---

## Épico 7 — Criação de Estrutura de Campanhas
**Objetivo:** Permitir a montagem e publicação de campanhas diretamente pelo sistema, sem precisar acessar as plataformas de ads.

### Stories

**E7-S1 — Configuração de campanha no sistema**  
Como gestor, quero montar a estrutura de uma campanha no Advezo, para publicá-la depois sem entrar no Gerenciador de Anúncios.  
**Pontos:** 8  
**AC:**
- Campos: nome da campanha, objetivo, orçamento (diário/total), data início/fim, plataforma de destino
- Suporte a segmentação básica: localização, idade, gênero, interesses (conforme disponível na API)
- Campanha salva em rascunho antes de publicar
- Validação dos campos obrigatórios antes de permitir publicação

---

**E7-S2 — Upload de criativos**  
Como gestor, quero fazer upload de imagens e vídeos prontos, para vinculá-los aos anúncios que vou publicar.  
**Pontos:** 5  
**AC:**
- Upload aceita: JPG, PNG, MP4, MOV (limites de tamanho conforme especificações Meta/Google)
- Preview do criativo após upload
- Criativos armazenados no Supabase Storage, escopados por workspace
- Reutilização de criativos previamente uploadados para novos anúncios

---

**E7-S3 — Publicação de campanha via API**  
Como gestor, quero publicar a campanha configurada diretamente na conta do cliente, para não precisar recriar tudo na plataforma.  
**Pontos:** 13  
**AC:**
- Publicação via Meta Marketing API e/ou Google Ads API conforme plataforma selecionada
- Status de publicação exibido em tempo real: "Processando", "Publicado", "Erro"
- Erro retorna mensagem clara com causa e ação sugerida
- Após publicação, campanha aparece no histórico com link para a plataforma de origem
- Publicação não duplica campanha se executada mais de uma vez (validação por ID externo)

---

**E7-S4 — Histórico de campanhas criadas**  
Como gestor, quero ver o histórico de todas as campanhas criadas pelo sistema para um cliente, para rastrear o que foi publicado.  
**Pontos:** 3  
**AC:**
- Listagem por cliente: nome, plataforma, data de criação, status (ativo/pausado/encerrado), link externo
- Filtro por plataforma, período e status
- Detalhes da campanha incluem criativos usados e configuração aplicada

---

## Épico 8 — Painel do Cliente
**Objetivo:** Área exclusiva e simplificada para o cliente acessar seus relatórios aprovados.

### Stories

**E8-S1 — Interface do painel do cliente**  
Como cliente, quero ter uma área exclusiva com visual limpo, para ver meus relatórios sem confusão com ferramentas do gestor.  
**Pontos:** 5  
**AC:**
- Layout distinto do painel do gestor (sem menus operacionais)
- Exibe apenas: listagem de relatórios aprovados, botão de download PDF, dados de perfil básico
- Nenhum link ou acesso a outras seções do sistema
- Logo do workspace exibida no topo

---

**E8-S2 — Visualização de relatório no painel do cliente**  
Como cliente, quero visualizar meu relatório diretamente no navegador, para não precisar baixar o PDF sempre.  
**Pontos:** 5  
**AC:**
- Relatório renderizado na web com métricas principais em destaque
- Gráficos de evolução de gasto, cliques e impressões por período
- Comentários/anotações do gestor exibidos como contexto
- Layout responsivo e legível no mobile

---

**E8-S3 — Notificação de novo relatório para o cliente**  
Como cliente, quero receber uma notificação quando um novo relatório for aprovado, para saber quando acessar.  
**Pontos:** 2  
**AC:**
- Email enviado automaticamente quando gestor aprova relatório
- Email contém link direto para o relatório no painel do cliente
- Email com identidade visual do workspace (logo + nome)

---

## Épico 9 — Mobile
**Objetivo:** Garantir que todos os módulos sejam plenamente usáveis em dispositivos móveis.

### Stories

**E9-S1 — Layout responsivo global**  
Como usuário mobile, quero que a plataforma funcione bem no meu celular, para não precisar de computador para tarefas rápidas.  
**Pontos:** 8  
**AC:**
- Breakpoints implementados: 375px (mobile), 768px (tablet), 1280px+ (desktop)
- Nenhum elemento com overflow horizontal em mobile
- Inputs e botões com tamanho adequado para toque (mínimo 44x44px)
- Testar em Chrome mobile, Safari iOS e Samsung Browser

---

**E9-S2 — UX de dashboard no mobile**  
Como gestor, quero ver o dashboard de monitoramento de forma clara no celular, para verificar alertas em qualquer lugar.  
**Pontos:** 5  
**AC:**
- Cards de contas empilhados verticalmente no mobile
- Indicadores de status visíveis sem scroll horizontal
- Alertas exibidos em destaque no topo da tela em mobile
- Navegação por bottom tab bar no mobile (ao invés de sidebar)

---

**E9-S3 — Upload mobile de criativos**  
Como gestor, quero fazer upload de criativos pelo celular usando câmera ou galeria, para agilizar o fluxo sem precisar do computador.  
**Pontos:** 3  
**AC:**
- Input de arquivo com suporte a `capture="environment"` no iOS e Android
- Preview do criativo antes de confirmar upload
- Feedback de progresso durante upload
- Compatível com arquivos de galeria e câmera nos principais browsers mobile

---

## Resumo de Esforço por Épico

| Épico | Stories | Total de Pontos |
|---|---|---|
| E1 — Autenticação e Workspaces | 7 | 26 |
| E2 — Gestão de Clientes | 4 | 13 |
| E3 — Integração com APIs de Ads | 4 | 32 |
| E4 — Monitor de Verbas | 4 | 21 |
| E5 — Relatórios | 5 | 26 |
| E6 — Análise com IA | 3 | 18 |
| E7 — Criação de Campanhas | 4 | 29 |
| E8 — Painel do Cliente | 3 | 12 |
| E9 — Mobile | 3 | 16 |
| **Total** | **37** | **193** |

---

## Sequência de Entrega Sugerida (por dependências)

```
Fase 1 — Fundação (E1 + E2)
  ↓
Fase 2 — Dados (E3 + E4)
  ↓
Fase 3 — Entrega de Valor (E5 + E8)
  ↓
Fase 4 — Inteligência (E6 + E7)
  ↓
Fase 5 — Polimento (E9 — mobile QA transversal)
```

**Notas de dependência:**
- E2 depende de E1 (workspaces precisam existir para cadastrar clientes)
- E3 depende de E2 (contas de ads são vinculadas a clientes)
- E4 depende de E3 (monitor consome dados sincronizados)
- E5 depende de E3 e E2 (relatórios usam dados de campanhas)
- E6 depende de E3 e E4 (IA analisa dados já sincronizados)
- E7 depende de E3 (publicação usa tokens OAuth já conectados)
- E8 depende de E5 (painel do cliente exibe relatórios)
- E9 é transversal — pode ser feito em paralelo com Fases 3/4
