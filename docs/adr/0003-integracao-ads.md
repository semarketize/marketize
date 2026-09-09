# ADR-0003 — Integração com plataformas de Ads

**Status:** Aceito · **Data:** 03/09/2026
**Emendado por:** [ADR-0006](0006-criacao-autonoma-de-campanha.md) (08/09/2026) — `criar_campanha` passa a admitir `auto` por conta. A linha "Motor de autonomia" da tabela de guardrails (§6) está superada; os demais guardrails permanecem válidos e ganham reforço.

## Contexto

O agente Gestor de Mídia precisa criar e otimizar campanhas nas contas de anúncio **dos clientes** — contas que pertencem a outras empresas, não à Marketize.

Estado do acesso em 03/09/2026:
- **Meta:** negócio verificado, app publicado, acesso a contas de terceiros **já liberado**
- **Google Ads:** developer token **ainda não obtido**

Isso é relevante porque os requisitos de acesso são a fonte de latência, não o código:

- **Meta** exige App Review **e** Business Verification, e o review pede demonstração de um fluxo de onboarding funcionando. Separadamente, o tier Full exige 500 chamadas à Marketing API em 15 dias com erro abaixo de 15%. São dois caminhos independentes. *Ambos já vencidos.*
- **Google Ads** concede Basic Access em até 5 dias úteis, e o piloto de brand verification (jul/2026) reduz para horas. Basic permite 15.000 operações/dia.

## Decisão

### 1. O token do Google é tarefa de calendário da Fase 0

Solicitar o developer token **no dia 1**, em paralelo ao código, junto com a brand verification para acelerar a fila. Não é trabalho de engenharia; é espera. Deixar para a Fase 7 adiaria o projeto sem necessidade.

### 2. Auditoria de escopo antes de dimensionar a integração

Primeira task da Fase 7: verificar **na prática** o que os tokens atuais permitem, em vez de assumir. Barato, e evita descobrir limite em produção.

### 3. Adapter por plataforma atrás de uma interface comum

`packages/ads` expõe uma interface única; `MetaAdsAdapter` e `GoogleAdsAdapter` implementam. O `agents-core` produz **intenções de ação** abstratas e nunca conhece a plataforma — o que permite testar agente sem tocar API de anúncio.

### 4. Leitura antes de escrita

A ingestão de métricas (Fase 7) precede a escrita de campanha (Fase 8), por duas razões: entrega relatório de performance cedo (valor imediato para o cliente pelo WhatsApp), e exercita o adapter em caminho reversível antes de confiar dinheiro a ele.

### 5. Ingestão incremental, nunca varredura completa

Este é o maior risco de saturação do produto. Contrato:
- Sync incremental por watermark de data, jamais full-scan
- Cloudflare Queues com rate limit e retry exponencial
- Uma falha de conta não interrompe a ingestão das demais

### 6. Guardrails obrigatórios antes da escrita autônoma (Fase 8)

Nenhum destes é opcional:

| Guardrail | Regra |
|---|---|
| Idempotência | Chave derivada de `(account_id, action_id)` em toda escrita |
| Teto de gasto | Verificado **antes** da chamada, por conta |
| Dry-run | Toda operação de escrita roda em simulação antes do modo real |
| Kill switch | Global e por conta, interrompe escrita imediatamente |
| Motor de autonomia | ~~`criar_campanha` e `alterar_publico` **nunca** automáticos no MVP~~ — **superado pelo ADR-0006.** Vale: `alterar_publico` e `trocar_criativo` nunca automáticos; `criar_campanha` automático só dentro do envelope do ADR-0006 |
| Auditoria | Toda escrita registrada com autor, intenção, payload e resultado |

### 7. Escopo fechado em Meta e Google

O MND cita TikTok Ads e Mercado Livre Ads. Ficam fora do MVP.

### 8. Onboarding do cliente por Facebook Login for Business, nunca por convite manual

O cliente concede acesso à conta de anúncio dentro do próprio `app.semarketize.com`, por um modal embutido da Meta (**Facebook Login for Business**) — ele não navega para fora da plataforma. Ao aprovar, a Marketize recebe um **System User Access Token** vinculado ao `client_business_id`, com escopos `ads_management` e `business_management`. É o mesmo modelo de acesso de parceiro do item 3, só que a concessão em si é automatizada em vez de manual.

Alternativa descartada explicitamente: o fluxo clássico de convite (`POST /{business_id}/business_users`, cliente aceita depois na própria Business Manager dele) tira o cliente da plataforma e depende de ele achar uma notificação — inaceitável para o público-alvo (dono de negócio local, leigo em Ads).

**A estrutura (Business Manager, ad account) é sempre criada e possuída pelo cliente, nunca pela Marketize — mesmo quando o cliente não tem nada disso ainda.** A Meta permite criar o Business Portfolio dentro do próprio modal do Login for Business, preenchido pelo cliente com os dados legais do negócio dele.

Foi avaliado e **rejeitado** o caminho de a Marketize criar o ad account programaticamente do seu próprio lado, sem o cliente preencher nada: tecnicamente mais simples, mas o ad account nasceria dentro da Business Manager da Marketize, não do cliente. Isso violaria o item 4 do PRD e o MND seção 4 ("a Marketize nunca é dona da conta nem intermedia verba de mídia") e prenderia o histórico de aprendizado da campanha à Marketize se o cliente saísse — o oposto do modelo de parceiro que este ADR estabelece. Fricção maior de onboarding para clientes sem nenhuma presença na Meta é o custo aceito dessa escolha.

Casos de onboarding cobertos pelo mesmo fluxo, sem reunião com a equipe em nenhum deles:

| Estado do cliente | O que acontece no modal |
|---|---|
| Já impulsionou post (tem conta business/creator e ad account implícito) | Login aprova acesso à estrutura já existente |
| Instagram business, nunca anunciou | Login cria ad account dentro do modal |
| Instagram pessoal, nunca converteu | Precisa converter para business/creator primeiro — ação rápida no próprio Instagram, fora do modal, mas sem sair da Marketize |
| Sem nenhuma conta Meta | Precisa criar login Meta — piso absoluto, não há como automatizar isso |

## Consequências

### Positivas
- Meta já liberada permite escrita autônoma dentro do MVP
- Ordem leitura → escrita entrega valor antes de assumir risco financeiro
- Interface comum permite adicionar TikTok depois sem tocar nos agentes
- Adapters testáveis isoladamente

### Negativas e riscos
- **Agente com escrita tem acesso a dinheiro real do cliente.** É o risco mais alto do produto. Endereçado pelos guardrails acima e por `gsd-secure-phase` como gate obrigatório da Fase 8
- Token do Google pode atrasar → mitigado por iniciar no dia 1; a integração Meta não fica bloqueada por ele
- Basic Access do Google limita a 15.000 operações/dia → suficiente na escala do MVP, revisar ao aproximar

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Agente planeja, humano executa nas plataformas | Menor risco, mas o acesso Meta já está liberado — não há razão para abrir mão da automação que o modelo de negócio pressupõe |
| Escrita autônoma desde a Fase 7 | Confia dinheiro do cliente a um caminho não exercitado. A ordem leitura → escrita custa pouco e reduz muito |
| Incluir TikTok e Mercado Livre no MVP | Amplia superfície de integração antes de provar a primeira |
| Convite manual de parceiro (cliente aceita fora da plataforma) | Tira o cliente do app, depende de ele achar a notificação na própria Business Manager — fricção alta para público leigo |
| Marketize cria e possui o ad account do cliente via API | Mais simples de automatizar, mas viola "Marketize nunca é dona da conta" (MND seção 4) e prende o histórico da campanha à Marketize se o cliente sair |
