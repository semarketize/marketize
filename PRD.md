# PRD — Marketize

*Versão 1.0 · 03/09/2026 · Deriva de `marketize-modelo-de-negocio.md` (MND)*

---

## 1. Objetivo

Construir a plataforma que operacionaliza a Marketize: uma agência de marketing operada por agentes de IA, que faz gestão de tráfego pago para negócios físicos locais, monetizada por fee sobre o investimento em mídia — sem taxa de adesão.

**Sucesso do MVP:** um dono de negócio se cadastra sozinho, preenche o contexto do negócio, recebe um plano estratégico e um plano de mídia gerados por IA, aprova, paga o fee, e tem a campanha no ar — com supervisão humana da equipe Marketize nos pontos de confiança, e sem que a equipe precise crescer proporcionalmente ao número de clientes.

**Não-objetivo do MVP:** substituir o julgamento humano. O produto automatiza execução (subir campanha, otimizar, reportar) e mantém julgamento estratégico sob revisão humana configurável.

---

## 2. Premissas assumidas

Estas são decisões que tomei na ausência de definição explícita. **Corrija qualquer uma antes da Fase 1.**

1. **1 usuário : 1 conta** no MVP. O schema já carrega `account_id` separado de `user_id` para suportar múltiplos usuários por conta depois, sem migração.
2. **Moeda única: BRL.** Sem multi-moeda, sem internacionalização no MVP.
3. **Idioma único: pt-BR** em toda a interface e em toda saída dos agentes.
4. **O cliente conecta a própria conta de anúncios** (Meta/Google). A Marketize nunca é dona da conta nem intermedia verba de mídia — conforme MND seção 4. A conexão acontece por **Facebook Login for Business**, modal embutido no `app.semarketize.com` — o cliente não sai da plataforma nem precisa de reunião com a equipe, mesmo sem Business Manager prévia (detalhe do mecanismo e casos de onboarding cobertos em ADR-0003 §8).
5. **Plano Premium fica fora do MVP** (MND o coloca na fase 2). O schema já carrega `plan_tier` para o upsell do agente funcionar como gancho comercial desde o início.
6. **Área de membros usa YouTube não-listado** como provedor de vídeo. Sem upload nem hospedagem de vídeo.
7. **Um único fuso: America/Sao_Paulo** para régua de reativação e agregação diária de métricas.
8. **LGPD tratada como requisito, não como fase.** Base legal, retenção e direito de exclusão entram no modelo de dados desde a Fase 0.

---

## 3. Problema

Dono de negócio físico local (restaurante, clínica, loja, barbearia) quer vender mais e confunde "estar no digital" com "postar" ou "impulsionar". Contrata agência, recebe entrega fragmentada, não vê venda subir, se frustra.

Dados de mercado citados no MND: **74% dos MEIs priorizam IA para marketing, e a falta de orientação é o maior obstáculo**; **71% das empresas brasileiras não bateram metas de marketing em 2024**. O gargalo é ausência de método integrado, não falta de ferramenta.

As três falhas estruturais do modelo de agência que o produto ataca: não escala sem crescer equipe, o ticket de PME não sustenta serviço dedicado, e o cliente nunca fica resolvido.

---

## 4. Personas

| Persona | Quem é | Precisa | Superfície |
|---|---|---|---|
| **Dono de negócio local** | Restaurante, clínica, loja, barbearia. Baixa maturidade digital, sem equipe de marketing. Investe R$300–5.000/mês em mídia | Vender mais sem virar especialista em anúncio, e entender o que está acontecendo | `app.semarketize.com` + WhatsApp |
| **Operador Marketize** | Equipe interna. Supervisiona os agentes, aprova o que exige julgamento, dá devolutiva ao cliente | Ver tudo que os agentes fizeram, intervir rápido, controlar a autonomia por cliente | `gestor.semarketize.com` |
| **Administrador** | Marco / responsável técnico | Gerir usuários, bloquear contas, definir política global de autonomia, auditar acessos | `gestor.semarketize.com` |

---

## 5. As seis questões em aberto do MND, respondidas

O MND seção 10 deixou seis perguntas para o PRD. Respostas:

**5.1 — O que o agente faz sozinho e quando escala para humano?**
Governado pelo `autonomy_policy`, configurável por conta com default global. No MVP o default é conservador: o agente **propõe**, o humano **aprova**. Ações de baixo risco e reversíveis podem ser marcadas como automáticas por conta — ajuste de orçamento dentro de ±20% com teto absoluto, pausar campanha, retomar campanha.

**Criar campanha é elegível a execução automática por conta (ADR-0006)**, com default global em aprovação humana. Quando ligada, executa apenas dentro do envelope: no máximo 20% da verba mensal por campanha, 40% acumulado no mês, 2 campanhas por semana, prazo obrigatório de no máximo 14 dias, e criativo já aprovado na conta. A criação autônoma acontece **dentro de um plano de mídia que o cliente já aprovou** (RF-13 e RF-21) — o que a autonomia dispensa é a conferência do operador campanha a campanha, não o aceite do cliente.

Alterar público e subir criativo novo **sempre** exigem aprovação humana no MVP, independentemente da configuração. Escala para humano também por gatilho: erro de API, gasto acima do teto, ou baixa confiança declarada pelo próprio agente.

**5.2 — Formato da interação por WhatsApp?**
Linguagem natural como padrão, com fallback guiado. O agente interpreta o pedido; quando a intenção é ambígua ou a ação é sensível, ele oferece opções numeradas em vez de adivinhar. Ações que alteram campanha sempre pedem confirmação explícita antes de executar, mesmo quando a policy permite automático.

**5.3 — Régua de reativação?**
Dispara para conta cadastrada que nunca rodou campanha: **D+3, D+7 e D+14** após o cadastro. Máximo de 3 mensagens; depois disso o contato para. Opt-out obrigatório em toda mensagem, e opt-out encerra a régua permanentemente. Uma campanha ativada em qualquer momento cancela as mensagens restantes.

**5.4 — Como premium e grátis se conectam tecnicamente?**
**Mesma plataforma, feature flags por `plan_tier` na conta.** Não são duas experiências. O agente Gestor de Mídia consulta o tier ao montar o plano de mídia; quando identifica necessidade de criativo e o tier é grátis, emite a oferta de upsell em vez de bloquear o fluxo.

**5.5 — Portal do cliente: grátis vs premium?**
Grátis: dashboard de campanhas e métricas, envio de solicitações, histórico e devolutivas, área de membros, upload do próprio criativo, plano estratégico e plano de mídia gerados por IA.
Premium (fase 2, fora do MVP): criativos curados em tendência, acesso a consultor humano, direcionamento estratégico contínuo, criação de imagem e roteiro de vídeo.

**5.6 — Área de membros?**
Hierarquia módulo → curso → aula. Vídeo por YouTube não-listado, embedado. Registro de progresso por aula. Disponível para todos os tiers no MVP — funciona como retenção e ativação de conta cadastrada que ainda não rodou campanha.

---

## 6. Escopo

### Dentro do MVP

- Cadastro gratuito e onboarding com contexto do negócio
- Painel cliente: visualização, solicitações, histórico, área de membros
- Painel gestor: fila de solicitações, aprovação, devolutiva, gestão e bloqueio de usuários, policy de autonomia, audit log
- Agente Estrategista e agente Gestor de Mídia Paga (text-only)
- Cálculo de fee por faixa e gate server-side de ativação por pagamento confirmado
- Integração Meta Ads e Google Ads (leitura de métricas e escrita de campanha)
- WhatsApp: solicitação, relatório, suporte, régua de reativação
- Área de membros

### Fora do MVP (explicitamente)

- Assinatura Premium e cobrança recorrente (MND fase 2)
- Geração de imagem, carrossel e roteiro de vídeo (premium, fase 2)
- Marketplace de profissionais e de ferramentas (MND fase 3)
- Agentes além dos dois definidos
- Multi-usuário por conta, multi-moeda, multi-idioma
- TikTok Ads e Mercado Livre Ads (o MND cita, mas o MVP fecha em Meta + Google)
- Redução de fee para assinantes premium — o MND marca como não validada
- Base de conhecimento com RAG — instruções versionadas em arquivo no MVP

---

## 7. Jornadas

As jornadas abaixo descrevem a **sequência de negócio**. A tradução delas em telas, menus e estados está em `docs/fluxo-e-navegacao.md`, e as decisões estruturais de fluxo no ADR-0007.

### 7.1 Ativação do cliente

1. Cadastro gratuito em `app.semarketize.com`
2. Onboarding: questionário de contexto do negócio (segmento, público, oferta, diferencial, ticket, região, objetivo, verba pretendida)
3. Agente Estrategista gera plano estratégico a partir do contexto
4. Cliente revisa e aprova o plano
5. Agente Gestor de Mídia gera plano de mídia e mapa de necessidades
6. Falta criativo? Cliente sobe o próprio, ou recebe oferta de upsell premium
7. Cliente conecta a conta de anúncios
8. Sistema calcula o fee sobre a verba e gera a cobrança
9. **Pagamento confirmado por webhook** → campanha sai da fila e é ativada
10. Relatórios de performance chegam pelo WhatsApp

### 7.2 Solicitação de ajuste

1. Cliente envia solicitação (painel ou WhatsApp)
2. `autonomy_policy` avalia o tipo de ação para aquela conta
3. `auto` → agente executa, registra e notifica o cliente
4. `requer_aprovacao_humana` → entra na fila do painel gestor
5. Operador aprova, rejeita ou ajusta, e escreve a devolutiva
6. Cliente recebe o resultado com a justificativa

### 7.3 Supervisão

1. Operador abre `gestor.semarketize.com`
2. Vê fila de solicitações pendentes e o histórico de ações dos agentes
3. Acessa qualquer conta de cliente — **e o acesso é gravado em `audit_log`**
4. Ajusta a policy de autonomia daquela conta
5. Bloqueia usuário quando necessário

---

## 8. Requisitos funcionais

### Identidade e contas

- **RF-01** — Cadastro gratuito com e-mail e senha, com verificação de e-mail.
- **RF-02** — Autenticação separada por superfície: credencial de cliente não acessa `gestor.semarketize.com`.
- **RF-03** — Cada conta acessa exclusivamente os próprios dados, com isolamento imposto pelo banco (RLS), não apenas pela aplicação.
- **RF-04** — Administrador pode bloquear e desbloquear usuário; conta bloqueada perde acesso imediatamente e tem campanhas pausadas.
- **RF-05** — Todo acesso de operador a dados de conta de cliente é gravado em `audit_log` com autor, ação, alvo e timestamp.

### Onboarding e contexto

- **RF-06** — Questionário de onboarding captura o contexto do negócio em formato estruturado e versionado.
- **RF-07** — O contexto é a entrada obrigatória dos dois agentes; nenhum plano é gerado sem ele.
- **RF-08** — O cliente pode revisar e atualizar o contexto, e a atualização gera nova versão sem apagar a anterior.

### Painel cliente

- **RF-09** — Dashboard com campanhas, status e métricas de performance da própria conta.
- **RF-10** — Envio de solicitações com tipo, descrição e anexo opcional.
- **RF-11** — Histórico de solicitações com status e devolutiva do operador.
- **RF-12** — Upload de criativo próprio.
- **RF-13** — Visualização e aprovação do plano estratégico e do plano de mídia.

### Painel gestor

- **RF-14** — Fila de solicitações pendentes, ordenável e filtrável por conta, tipo e idade.
- **RF-15** — Aprovar, rejeitar ou ajustar uma solicitação, sempre com devolutiva textual obrigatória.
- **RF-16** — Acesso completo a qualquer conta de cliente, com todas as funcionalidades daquela conta.
- **RF-17** — Configurar `autonomy_policy` por conta e o default global.
- **RF-18** — Visualizar o histórico completo de ações dos agentes, com entrada, saída e decisão de policy.
- **RF-19** — Gestão de usuários: listar, bloquear, desbloquear, alterar tier.

### Agentes

- **RF-20** — Agente Estrategista gera plano estratégico a partir do contexto do negócio, em JSON estruturado e markdown legível.
- **RF-21** — Plano estratégico requer aprovação do cliente antes de seguir para o Gestor de Mídia.
- **RF-22** — Agente Gestor de Mídia gera plano de mídia e mapa de necessidades a partir do plano aprovado.
- **RF-23** — Ao identificar necessidade de criativo em conta de tier grátis, o agente emite oferta de upsell premium sem bloquear o fluxo.
- **RF-24** — Toda ação de agente passa pelo `autonomy_policy` antes de executar.
- **RF-25** — Instruções e regras dos agentes ficam versionadas em arquivo, com rollback por Git.
- **RF-42** — Campanha criada automaticamente respeita o envelope do ADR-0006 (percentual por campanha, acumulado mensal, frequência, prazo máximo, criativo aprovado), verificado antes da chamada à plataforma.
- **RF-43** — Toda campanha criada automaticamente notifica cliente e operador com a intenção do agente, o payload e o envelope consumido, e pode ser pausada direto da notificação.

### Fee e pagamento

- **RF-26** — Fee calculado server-side por faixa de investimento (30% / 20% / 15% / 10% / negociado acima de R$1M).
- **RF-27** — O valor base do fee é **verificado por API**, nunca informado pelo cliente. A definição exata da base está em aberto (Q6) — ver seção 11.
- **RF-28** — Campanha só transiciona para `ativa` após confirmação de pagamento via webhook, processada server-side.
- **RF-29** — Processamento de webhook idempotente por identificador de pagamento.
- **RF-30** — Cliente vê o cálculo do fee com a faixa aplicada e a memória de cálculo.

### Integração Ads

- **RF-31** — Conectar conta de anúncios Meta e Google por OAuth, com token armazenado cifrado. No Meta, via Facebook Login for Business (modal embutido, sem sair da plataforma); estrutura (Business Manager, ad account) sempre criada e possuída pelo cliente, nunca pela Marketize (ADR-0003 §8).
- **RF-32** — Ingestão incremental de métricas com rate limit e retry, sem varredura completa.
- **RF-33** — Criação e alteração de campanha via API, com idempotência por chave de operação.
- **RF-34** — Teto de gasto por conta, verificado antes de qualquer operação de escrita.
- **RF-35** — Kill switch global e por conta, que interrompe toda escrita de agente imediatamente.

### WhatsApp

- **RF-36** — Receber solicitação por linguagem natural, com fallback guiado em caso de ambiguidade.
- **RF-37** — Confirmação explícita antes de qualquer ação que altere campanha.
- **RF-38** — Envio de relatório de performance conforme cadência definida.
- **RF-39** — Régua de reativação em D+3, D+7 e D+14, com no máximo 3 mensagens e opt-out obrigatório.

### Área de membros

- **RF-40** — Hierarquia módulo → curso → aula, com vídeo por embed do YouTube.
- **RF-41** — Registro de progresso por aula e por usuário.

---

## 9. Requisitos não-funcionais

### Segurança

- **RNF-01** — RLS habilitada em toda tabela com dado de cliente. **Tabela sem política quebra o CI.**
- **RNF-02** — Chave `service_role` nunca exposta ao browser; uso exclusivamente server-side.
- **RNF-03** — Bundle do app cliente não contém código, rota ou query administrativa.
- **RNF-04** — Tokens de OAuth de plataformas de Ads cifrados em repouso.
- **RNF-05** — Toda transição de estado que envolve dinheiro é server-side e não aceita origem no cliente.
- **RNF-06** — Rate limiting em autenticação e em endpoints de solicitação.

### Privacidade (LGPD)

- **RNF-07** — Base legal registrada por finalidade de tratamento.
- **RNF-08** — Direito de exclusão atendido com anonimização, preservando o histórico financeiro exigido por lei.
- **RNF-09** — Política de retenção definida por tipo de dado.

### Confiabilidade e performance

- **RNF-10** — Conexões ao banco sempre via pooler em modo transaction.
- **RNF-11** — Índices desenhados junto com o schema, não retrofitados.
- **RNF-12** — Alerta de saturação de IO e de conexões desde a Fase 0.
- **RNF-13** — Toda operação de escrita em Ads é idempotente e auditável.
- **RNF-14** — Falha de agente nunca deixa campanha em estado inconsistente.

### Custo

- **RNF-15** — Custo de infraestrutura abaixo de R$300/mês até 500 contas ativas.
- **RNF-16** — Camada de auth atrás de port trocável, para manter a migração em ordem de dias.

---

## 10. Métricas de sucesso

| Métrica | Alvo MVP | Por quê |
|---|---|---|
| Cadastro → onboarding completo | > 60% | Mede se o questionário é curto o bastante |
| Onboarding → plano aprovado | > 50% | Mede a qualidade percebida do agente Estrategista |
| Plano aprovado → campanha ativa | > 40% | Mede a fricção do fee e da conexão de conta |
| Solicitações resolvidas sem toque humano | > 30% | Mede se a automação está de fato escalando |
| Tempo mediano de resposta a solicitação | < 4h úteis | Promessa de serviço |
| Custo de infraestrutura por conta ativa | < R$1/mês | Sustenta a margem de 44% projetada |

---

## 11. Questões em aberto

| # | Questão | Quando decidir |
|---|---|---|
| Q1 | Provedor de pagamento do fee — precisa de PIX. Asaas ou Stripe | Fase 6 |
| ~~Q2~~ | ~~Provedor de WhatsApp — Cloud API oficial ou BSP~~ — **Decidido:** Cloud API oficial da Meta. WABA já provisionado e configurado | Resolvido em 09/09/2026 |
| Q3 | Cadência do relatório de performance — diário, semanal ou por evento | Fase 9 |
| Q4 | Escopo real dos tokens de Ads já concedidos | Fase 0, por auditoria |
| Q5 | Redução de fee para premium — não validada no MND | Pós-MVP |
| **Q6** | **Base de cálculo do fee** — ver 11.1 | **Antes da Fase 7. Bloqueante** |
| **Q7** | **Destino do upsell premium no MVP** — ver 11.2 | **Antes da Fase 5** |

### 11.1 — Q6: qual é a base de cálculo do fee?

O MND (seção 4) diz: *"O cliente primeiro paga à plataforma de mídia e só depois o sistema calcula a taxa e gera para pagamento; as campanhas só são de fato subidas após o pagamento da nossa taxa ser confirmado."*

Isso deixa três leituras possíveis, e elas geram produtos diferentes:

| Opção | Base | Consequência |
|---|---|---|
| **A** | Valor **aportado** na conta de anúncio | Verificável por API, cobrado antes de ativar — é a leitura mais fiel ao MND. Exige ler saldo/funding da conta |
| **B** | **Orçamento planejado** declarado no plano de mídia | Simples, mas é valor informado pelo cliente — viola o princípio de não confiar em entrada do cliente, e é burlável |
| **C** | **Spend realizado**, cobrado depois | Mais justo, mas contradiz "campanha só sobe após pagamento confirmado" — o gate deixaria de existir |

A escolha muda o modelo de dados, o momento da cobrança e a máquina de estado da campanha. **Não pode ser resolvida por suposição.**

### 11.2 — Q7: para onde vai o upsell premium no MVP?

RF-23 manda o agente oferecer criação de criativo premium quando a conta é do tier grátis. Mas a assinatura Premium está explicitamente fora do MVP (seção 6). **O cliente aceita a oferta e não há o que vender.**

Opções: (A) captura de interesse com follow-up manual da equipe — a oferta vira lead, não venda; (B) antecipar um checkout mínimo do Premium para dentro do MVP, ampliando escopo; (C) remover a oferta do MVP e reintroduzir na fase 2, perdendo o sinal de demanda.

---

## 12. Rastreabilidade

Cada RF deste documento aparece em ao menos uma capacidade do `SPEC.md` e em ao menos uma task. A checagem de rastreabilidade é executada e **os buracos são reportados**, não presumidos ausentes.
