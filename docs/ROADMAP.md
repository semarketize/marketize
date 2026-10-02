# ROADMAP — Marketize

*Versão 2.0 · 02/10/2026 · Deriva de `PRD.md` e `SPEC.md`*

Cada fase entrega uma fatia verificável. Uma fase só é considerada concluída quando **todos** os seus critérios de aceite passam — não quando as tasks estão marcadas.

---

## A ordem mudou em 02/10/2026

**O produto é o agente no WhatsApp; o painel é apoio** (ADR-0013). A versão 1.0 deste documento colocava o canal na Fase 9 de 11 — depois de dois painéis inteiros, dos dois agentes e da integração com a Meta. Era construir o apoio antes do produto.

O canal subiu para a Fase 1. Os painéis desceram para as Fases 8 e 9, e **isso não é adiar trabalho feito**: as telas já existem, construídas sobre fixtures e revisadas. O que aquelas fases passam a significar é **ligar dado real no que já está desenhado**.

| Fase nova | O quê | Era |
|---|---|---|
| 0 | Fundação | 0 |
| 1 | **WhatsApp** | 9 |
| 2 | Onboarding e contexto | 1 |
| 3 | Agente Estrategista | 4 |
| 4 | Agente Gestor de Mídia | 5 |
| 5 | Ads: leitura | 6 |
| 6 | Taxa e gate de pagamento | 7 |
| 7 | Ads: escrita | 8 |
| 8 | Painel cliente | 2 |
| 9 | Painel gestor | 3 |
| 10 | Área de membros | 10 |
| 11 | Endurecimento e lançamento | 11 |

**Documentos escritos antes de 02/10/2026 usam a numeração antiga.** Os ADRs são registros datados e não foram reescritos — a tabela acima traduz. Atenção a uma armadilha: o modelo de negócio também fala em "fase 2" e "fase 3", para o premium e o marketplace, e **aquilo não é fase do roadmap**.

---

## Linha de corte do MVP

**Fases 0 a 7 formam o MVP.** Ao fim da Fase 7 o produto é lançável: o cliente conversa pelo WhatsApp, recebe plano, paga a taxa por PIX e tem a campanha no ar.

As Fases 8 e 9 vêm logo em seguida e são as que ligam dado real nos painéis. **A Fase 9 ganha prioridade sobre a 8 se a operação crescer antes:** sem o painel do gestor, acompanhar o que os agentes fizeram depende de ler log e banco. O `audit_log` registra desde a Fase 0, então o dado existe — o que falta é a tela.

A Fase 10 (área de membros) está fora do MVP apesar de simples, porque não bloqueia receita. Ela ganha prioridade se a métrica de ativação mostrar muitas contas cadastradas que não rodam campanha — é aí que ela vira ferramenta de ativação, não conteúdo.

---

## Fase 0 — Fundação

**Módulos:** `platform-foundation`, `identity`

**Entrega:** monorepo funcionando, dois apps no ar em seus subdomínios, identidade pelo telefone, autenticação separada por superfície, base de RLS e auditoria.

**Tarefas de calendário (começam no dia 1, em paralelo ao código):**
- Auditar o escopo real dos tokens Meta já concedidos — **incluindo `instagram_basic` e a listagem de mídia da conta**, de que o RF-53 depende
- ~~Solicitar developer token do Google Ads~~ — deixou de ser tarefa da Fase 0 pelo ADR-0011; vira preparação da primeira fase pós-MVP

**Critérios de aceite:**
- [ ] `app.semarketize.com` e `gestor.semarketize.com` no ar, com TLS, servidos por builds separados
- [ ] Credencial de cliente **não** autentica no painel gestor — provado por teste
- [ ] `pnpm db:check-rls` roda no CI e **falha quando provocado** com tabela sem política
- [ ] Teste de isolamento: conta A não enxerga dado da conta B
- [ ] Pooler em modo transaction em uso; conexão direta na 5432 não existe no código
- [ ] `audit_log` grava acesso de operador a dado de cliente
- [ ] Alerta de IO e de conexões configurado
- [ ] Port de auth em `packages/auth` — nenhum app importa o SDK do Supabase diretamente
- [ ] **Telefone como identidade**, único, e tabela de ligação usuário ↔ contas (ADR-0014, RF-61) — a tabela `users` com `account_id` como coluna única não suporta um usuário com dois negócios
- [ ] **Link mágico ponta a ponta** (RF-60): código de uso único e 15 minutos, só o resumo criptográfico no banco, trocado por sessão e **queimado**; teste prova que o segundo uso falha
- [ ] Sessão renova a cada uso; ação sensível exige link novo
- [ ] A tela que pede o número responde o mesmo exista ou não a conta, e tem limite por número — senão o site vira conferidor de quem é cliente
- [ ] Nenhuma senha no app do cliente; o gestor mantém e-mail e senha

---

## Fase 1 — WhatsApp

**Módulos:** `whatsapp-channel`
**Provedor:** Cloud API oficial da Meta — decidido, WABA já provisionado (Q2 do PRD resolvido em 09/09/2026)
**Gate obrigatório:** `gsd-secure-phase` — é aqui que a identidade do cliente passa a existir

**Entrega:** o número fala com o agente. É a primeira fatia do produto, e é o que todas as fases seguintes pressupõem.

**Critérios de aceite:**
- [ ] Webhook recebe mensagem com **assinatura verificada**; payload inválido é recusado
- [ ] O número resolve a conta **antes** de o modelo ser chamado — teste prova que dois números não enxergam dado um do outro (ADR-0014 §6)
- [ ] A janela de papel `sistema` resolve **só** o número, troca para `cliente` em seguida e grava em `audit_log` — auditado no código
- [ ] Número desconhecido cria usuário e **conversa livremente**, sem pedir nada (RF-59)
- [ ] Ação que mexe na conta exige cadastro completo, e o agente manda o **link pré-preenchido** com nome e telefone do webhook (RF-58)
- [ ] Cadastro grava o que o Asaas exige e cria o cliente lá, com `externalReference` apontando para o nosso `account_id`
- [ ] Usuário com mais de um negócio: o agente **nomeia o negócio** antes de qualquer ação com dinheiro (RF-61) — teste prova que a confirmação carrega o nome
- [ ] Todo link que o agente manda aponta para o passo exato, nunca para a raiz do portal (RF-64)
- [ ] Solicitação em linguagem natural vira registro em `requests`
- [ ] Imagem enviada na conversa vira criativo da galeria da conta, armazenado em Supabase Storage (RF-55)
- [ ] Link de publicação do Instagram colado na conversa é resolvido contra a listagem da própria conta (RF-53)
- [ ] Intenção ambígua oferece opções numeradas em vez de adivinhar
- [ ] **Confirmação explícita antes de qualquer ação que altere campanha**
- [ ] Relatório de performance entregue na cadência definida
- [ ] Régua de reativação em D+3, D+7, D+14, **no máximo 3 mensagens**
- [ ] Opt-out encerra a régua permanentemente
- [ ] Campanha ativada cancela as mensagens restantes

---

## Fase 2 — Onboarding e contexto do negócio

**Módulos:** `business-context`

**Entrega:** o contexto do negócio que alimenta os dois agentes, capturado **na conversa**, com o portal mostrando o que o agente entendeu.

**Telas:** `/comecar` (revisão), `/configuracoes/negocio` — `docs/fluxo-e-navegacao.md` §3

**Critérios de aceite:**
- [ ] **Briefing pela conversa, aceitando áudio** (RF-63) — é a vantagem que o canal tem e que nenhuma tela replica: "me conta o que você vende" por áudio leva 20 segundos
- [ ] `/comecar` mostra o que o agente entendeu, e o cliente corrige o que estiver torto
- [ ] As duas entradas escrevem no **mesmo contexto versionado**; quem responde por último vence, e o agente confirma o que mudou
- [ ] Questionário salva contexto estruturado e versionado
- [ ] **Onboarding em 3 passos temáticos (3-3-2)**, com medidor começando em 1/4 (ADR-0007 §2)
- [ ] **Autosave ao avançar de passo** — contexto parcial é estado válido e retomável, não rascunho descartável
- [ ] Atualizar contexto cria nova versão sem apagar a anterior
- [ ] Taxa de conclusão do onboarding instrumentada (meta: >60%)
- [ ] Contexto incompleto bloqueia geração de plano, com mensagem clara

---

## Fase 3 — Agente Estrategista

**Módulos:** `agents-core`, `agent-strategist`
**Antes de planejar:** `gsd-ai-integration-phase` → AI-SPEC com plano de avaliação

**Critérios de aceite:**
- [ ] Plano gerado a partir do contexto, em JSON validado por schema e markdown legível
- [ ] Cliente aprova ou rejeita; sem aprovação não segue para o Gestor de Mídia
- [ ] `stop_reason` verificado antes de ler conteúdo; `fallbacks` ativo
- [ ] `usage.cache_read_input_tokens` > 0 em execuções repetidas — prova que o cache funciona
- [ ] Evals do AI-SPEC passando no limiar definido
- [ ] Instruções versionadas em `packages/agents/knowledge/`
- [ ] Custo real por plano medido e registrado

---

## Fase 4 — Agente Gestor de Mídia Paga

**Módulos:** `agent-media-manager`
**Antes de planejar:** `gsd-ai-integration-phase`

**Critérios de aceite:**
- [ ] Plano de mídia e mapa de necessidades gerados a partir do plano aprovado
- [ ] Ferramentas expostas ao modelo são **somente-leitura** — auditado no código
- [ ] Agente emite intenção de ação; nunca executa diretamente
- [ ] Criativo sem legenda ou título recebe **sugestão** do agente, apresentada para confirmação do cliente — nunca aplicada direto (RF-56)
- [ ] Falta de criativo em conta grátis dispara oferta de upsell **sem bloquear o fluxo**
- [ ] Conta premium não recebe a oferta
- [ ] Evals passando, incluindo o disparo correto do gatilho por tier

---

## Fase 5 — Integração Ads: leitura

**Módulos:** `ads-integration` (leitura)

**Primeira task:** auditoria prática do escopo dos tokens.

Vem **antes** do fee porque o cálculo depende do valor aportado na plataforma de anúncio, que só é verificável por API. Ordem: leitura → fee → escrita.

**Telas:** `/ativar`, `/ativar/conectar`, `/negocio/conta-de-anuncios` — `docs/fluxo-e-navegacao.md` §3 e §7

**Critérios de aceite:**
- [ ] OAuth de Meta por **Facebook Login for Business** — modal embutido, cliente não sai da plataforma (ADR-0003 §8)
- [ ] **Tela de pré-enquadramento antes do modal da Meta** — o que a Marketize pode fazer, o que não pode, e que a conta continua no nome do cliente
- [ ] Onboarding cobre os **cinco** estados do cliente sem reunião manual: já impulsionou (estrutura implícita reconhecida), Instagram business sem anúncio prévio (ad account criado no modal), Instagram pessoal (conversão orientada fora do modal, dentro do próprio Instagram), sem conta Meta (criação de login), **Instagram business sem Página do Facebook** (ADR-0012)
- [ ] **Cada um dos cinco estados tem desfecho nomeado e caminho de recuperação** — nenhum cai em erro genérico
- [ ] **A ausência de Página é detectada em `/ativar/conectar`** — teste prova que a conta sem Página não chega a pagar a taxa para só então falhar
- [ ] Publicações do Instagram listadas por `GET /{ig-user-id}/media`, com imagem, legenda e permalink (RF-53)
- [ ] Link de post colado na conversa casa pelo `permalink` da listagem da própria conta — link de terceiro é recusado por construção (RF-53)
- [ ] **Escape humano após duas falhas de conexão** — cria `request` do tipo `conexao_conta` com o erro anexado
- [ ] **`/ativar` instrumentada por linha e por desfecho**, não só ativou/não ativou — sem isso o gargalo dos 40% não tem diagnóstico
- [ ] Business Manager e ad account criados sempre em nome do cliente — nunca da Marketize, mesmo quando criados dentro do fluxo
- [ ] Token cifrado em repouso; nunca em log
- [ ] Ingestão **incremental por watermark** — teste prova que não há varredura completa
- [ ] Rate limit e retry exponencial via Queues
- [ ] Falha em uma conta não interrompe a ingestão das demais
- [ ] Métricas visíveis no painel cliente
- [ ] Valor aportado na conta de anúncio legível por API — é a base do fee da fase seguinte

---

## Fase 6 — Taxa de gestão e gate de pagamento

**Módulos:** `campaigns`, `billing-fee`
**Gate obrigatório:** `gsd-secure-phase`
**Base de cálculo:** fixada pelo **ADR-0009** — pré-paga sobre a verba declarada, faixa acumulativa no ciclo
**Provedor:** Asaas — PIX e cartão avulsos (Q1, decidida em 24/09/2026)

O cálculo já existe e tem teste: `packages/core/src/taxa/`. Esta fase persiste o
estado de ciclo em volta dele e liga o gate.

**Critérios de aceite:**
- [ ] Taxa bate com as faixas do MND em teste de tabela, **incluindo bordas**: R$1.999, R$2.000, R$9.999, R$10.000, R$99.999, R$100.000, R$999.999, R$1.000.000
- [ ] Acima de R$1M retorna "negociado", nunca um percentual
- [ ] Faixa derivada do **acumulado do ciclo**, não da campanha — teste com três declarações somando a faixa seguinte
- [ ] Cruzar faixa no meio do ciclo recalcula o devido do ciclo inteiro e converte o excesso em verba sem taxa, na faixa nova
- [ ] A faixa **nunca piora** dentro do ciclo
- [ ] Verba sem taxa consumida **antes** de qualquer cobrança nova; conta para a faixa, não para o devido
- [ ] Verba sem taxa expira em 90 dias, com a data exposta ao cliente — expiração é `cron`, não cálculo em tempo de leitura
- [ ] Campanha **não ativa por nenhum caminho** exceto webhook confirmado — provado por teste que tenta burlar
- [ ] Verba declarada gravada como **teto de gasto na plataforma e lida de volta** antes de ativar; divergência bloqueia a ativação
- [ ] Webhook idempotente: entrega duplicada não ativa duas vezes nem cobra duas vezes
- [ ] Cliente vê a faixa aplicada, a memória de cálculo e o saldo de verba sem taxa
- [ ] **PIX entregue na conversa em três mensagens separadas** (RF-62): o que está sendo cobrado, o código copia-e-cola **sozinho**, e o QR como imagem. Teste prova que a mensagem do código não carrega mais nada — tocar e segurar copia a mensagem inteira
- [ ] Pagamento confirmado é avisado na conversa, nomeando o negócio e a campanha que subiu
- [ ] Incentivo de faixa **não é exibido** abaixo do ponto de virada de cada degrau — teste cobre R$900 e R$1.300 (não exibe) e R$1.800 (exibe)
- [ ] Recusa da campanha pela plataforma devolve a taxa integralmente
- [ ] Transição inválida de estado é erro, não no-op silencioso

---

## Fase 7 — Integração Ads: escrita autônoma

**Módulos:** `ads-integration` (escrita)
**Gate obrigatório:** `gsd-secure-phase`

**Critérios de aceite:**
- [ ] Criação e alteração de campanha via API, idempotente por `(account_id, action_id)`
- [ ] Anúncio a partir de publicação existente por `source_instagram_media_id`, sem re-upload — `instagram_user_id` e `page_id` enviados juntos (RF-54)
- [ ] Recusa de impulsionamento pela plataforma (música licenciada, parceria paga) é desfecho nomeado, não erro genérico
- [ ] Teto de gasto verificado **antes** da chamada — teste prova que estouro é recusado
- [ ] Dry-run obrigatório antes do modo real
- [ ] Kill switch global e por conta interrompe escrita **imediatamente** — testado
- [ ] `alterar_publico` e `trocar_criativo` com `origem: 'agente'` não executam sem aprovação humana, mesmo com policy adulterada — teste prova que a configuração é recusada
- [ ] `alterar_publico` e `trocar_criativo` com `origem: 'cliente'` executam **só depois** do diff confirmado; teste prova que o texto livre sozinho não escreve (ADR-0010)
- [ ] O diff mostra o estado **anterior** ao lado do novo, e a consequência antes da confirmação
- [ ] Toda execução de nível 2 registra o desfazer e a janela em que ele vale
- [ ] Default de `criar_campanha` por conta é **ligado**, e desligar é uma linha — teste cobre os dois sentidos
- [ ] Se o eval e o histórico de dry-runs do ADR-0006 §9 não estiverem registrados no fim da fase, o default volta a desligado
- [ ] Envelope de `criar_campanha` automático aplicado **antes** da chamada — teste prova recusa em cada limite: 20% por campanha, 40% acumulado no mês, 2/semana, 5/mês
- [ ] Campanha auto-criada tem data de término obrigatória, teto de 14 dias — sem prazo é erro, não default
- [ ] Auto-criação recusada quando não há criativo aprovado na conta; tier grátis dispara upsell
- [ ] Divergência entre dry-run e intenção **bloqueia** e cai na fila de aprovação — não gera apenas alerta
- [ ] Cliente e operador notificados de toda campanha auto-criada, com intenção, payload e envelope consumido
- [ ] Campanha auto-criada consome **verba taxada do ciclo** e nunca gera cobrança — sem verba taxada disponível, ela não sobe (ADR-0009, resolve o Risco 2 do ADR-0006)
- [ ] Os percentuais do envelope (20% / 40%) incidem sobre a verba taxada do ciclo — teste prova o denominador
- [ ] Toda escrita em `audit_log` com autor, intenção, payload e resultado
- [ ] Falha no meio da operação não deixa campanha em estado inconsistente

**→ Fim do MVP. Produto lançável:** o cliente conversa pelo WhatsApp, recebe plano, paga por PIX e tem a campanha no ar.

---

## Fase 8 — Painel cliente

**Módulos:** `client-portal`, `requests` (lado cliente)

**Entrega:** o cliente vê os próprios dados e envia solicitações.

**As telas já existem**, construídas sobre fixtures e revisadas. Esta fase liga dado real nelas — não desenha.

**Telas:** `/`, `/campanhas`, `/campanhas/{id}`, `/solicitacoes`, `/solicitacoes/nova`, `/negocio/criativos` — `docs/fluxo-e-navegacao.md` §3

**Critérios de aceite:**
- [ ] Dashboard mostra apenas dados da própria conta — verificado com duas contas reais
- [ ] **`/` opera nos dois modos** — slot de próximo passo antes da ativação, dashboard depois (ADR-0007 §1)
- [ ] Envio de solicitação com tipo, descrição e anexo
- [ ] Histórico com status e devolutiva
- [ ] Upload de criativo próprio
- [ ] Estados de página implementados: 404, 403, sessão expirada, offline (`fluxo-e-navegacao.md` §10)
- [ ] Análise de build confirma: bundle do cliente sem rota ou query administrativa
- [ ] Acessível por teclado e com contraste adequado nas telas principais

---

## Fase 9 — Painel gestor

**Módulos:** `admin-console`, `autonomy-policy`, `requests` (lado operador)

**Entrega:** supervisão completa e controle da autonomia dos agentes.

**As telas já existem.** Esta fase liga dado real. **Ela é antecipada se a operação crescer antes** — até lá, acompanhar os agentes depende de ler `audit_log` e banco.

**Gate obrigatório:** `gsd-secure-phase`

**Telas:** `/` (fila), `/fila/{id}`, `/contas`, `/contas/{id}/*`, `/atividade`, `/usuarios`, `/autonomia`, `/auditoria` — `docs/fluxo-e-navegacao.md` §4

**Critérios de aceite:**
- [ ] **A home do gestor é a fila, ordenada por idade decrescente** (ADR-0007 §6)
- [ ] Fila de solicitações filtrável por conta, tipo e idade
- [ ] Aprovar, rejeitar ou ajustar — **devolutiva textual obrigatória**, sem exceção
- [ ] Operador acessa qualquer conta, e **todo acesso grava em `audit_log`**
- [ ] **Read-through, nunca impersonação** — dados do cliente renderizam na moldura do gestor, com barra de contexto nomeando a conta (ADR-0007 §5)
- [ ] Trocar de conta volta para `/contas/{id}`, nunca para a página equivalente da conta anterior
- [ ] `KillSwitch` com estado legível, fixo na moldura — nunca atrás de menu
- [ ] `autonomy_policy` configurável por conta, com default global
- [ ] Motor **rejeita** configuração que marque `alterar_publico` ou `trocar_criativo` como automática
- [ ] `criar_campanha` é configurável por conta, default global `requer_aprovacao_humana` (ADR-0006)
- [ ] Ligar `criar_campanha: auto` numa conta exige eval registrado e histórico de dry-run sem divergência
- [ ] Bloqueio de usuário tira o acesso imediatamente e pausa campanhas
- [ ] Histórico de ações de agente visível, com entrada, saída e decisão de policy

---

## Fase 10 — Área de membros

**Módulos:** `members-area`

**Critérios de aceite:**
- [ ] Hierarquia módulo → curso → aula
- [ ] Vídeo por embed do YouTube não-listado
- [ ] Progresso por aula e por usuário
- [ ] Conteúdo respeita bloqueio de usuário

---

## Fase 11 — Hardening e lançamento

**Gate obrigatório:** `gsd-secure-phase` + `agent-skills:ship`

**Critérios de aceite:**
- [ ] **Instruções e regras dos dois agentes escritas e revisadas** — gate explícito de go-live
- [ ] Revisão de segurança completa sobre isolamento, privilégio administrativo e fluxo de dinheiro
- [ ] LGPD: base legal registrada, retenção definida, direito de exclusão funcionando com anonimização
- [ ] Logs estruturados, métricas RED e alertas por sintoma
- [ ] Plano de rollback testado, não apenas escrito
- [ ] Custo de infraestrutura medido e abaixo de R$300/mês

---

## Ordem de execução

**0 → 1 → 2** são estritamente sequenciais. Não há produto antes da Fase 1, e não há o que os agentes leiam antes da Fase 2.

A partir da Fase 3 há paralelismo possível:

- **3 → 4** sequencial (o Gestor de Mídia depende do plano do Estrategista)
- **5 → 6 → 7** sequencial e obrigatório nessa ordem: a leitura de Ads dá a base verificável da taxa, e o gate de pagamento precede a escrita real de campanha
- **8 e 9** dependem de 1 a 7 terem dado o que mostrar, e entre si são independentes
- **10** independente a partir da Fase 2

Sugestão de paralelização com duas frentes: `3 → 4` numa, `5 → 6 → 7` na outra, convergindo na 8.

**Correção registrada na revisão de 03/09/2026:** a ordem original colocava a taxa antes da leitura de Ads, o que tornava impossível calcular a taxa sobre valor verificado por API. Taxa e leitura foram trocadas de posição, e continuam nessa ordem.

**Corte de escopo de 01/10/2026 (ADR-0011):** o Google Ads saiu do MVP. As fases de Ads fecham numa plataforma só, e nenhuma fase depende da fila de aprovação do developer token.

**Inversão de 02/10/2026 (ADR-0013):** o WhatsApp saiu da Fase 9 e virou a Fase 1. Registrado na tabela do topo.
