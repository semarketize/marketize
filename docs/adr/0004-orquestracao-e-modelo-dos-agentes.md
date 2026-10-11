# ADR-0004 — Orquestração e modelo dos agentes

**Status:** Aceito · **Data:** 03/09/2026
**Emendado em 11/10/2026** — §3: o modelo passa a `claude-opus-5-5`, sucessor direto do Opus 5, a US$ 4/US$ 20 por milhão em vez de US$ 5/US$ 25. Detalhe e justificativa em [`docs/AI-SPEC-agente.md`](../AI-SPEC-agente.md) §2. A arquitetura não muda: é a troca de configuração que o próprio §3 previa.
**Emendado por:** [ADR-0006](0006-criacao-autonoma-de-campanha.md) (08/09/2026) e [ADR-0010](0010-autonomia-em-tres-niveis.md) (25/09/2026) — `criar_campanha` passa a ser elegível a execução automática. **A decisão central deste ADR permanece intacta:** o modelo continua sem ferramenta de escrita, continua emitindo apenas intenção, e quem chama a API de anúncio é o nosso código depois do motor de autonomia. O que mudou foi a política, não a arquitetura.

## Contexto

O MVP tem dois agentes, ambos text-only, sem geração de imagem:

- **Estrategista** — recebe o contexto do negócio e produz um plano estratégico, no nível de um gerente de marketing sênior.
- **Gestor de Mídia Paga** — recebe o plano aprovado e produz um plano de mídia mais o mapa do que é preciso para subir a campanha, incluindo o gatilho de upsell quando falta criativo e a conta é do tier grátis.

Ambos ganharão base de conhecimento própria. As instruções e regras precisam estar escritas e revisadas antes do go-live.

## Decisão

### 1. Nenhum dos dois é um "agente" no sentido de loop autônomo

Esta é a decisão central, e ela contraria a intuição inicial. Aplicando os quatro critérios de decisão (complexidade, valor, viabilidade, custo do erro):

| Agente | Forma real da tarefa | Superfície |
|---|---|---|
| Estrategista | Contexto entra → plano estruturado sai. Sem exploração aberta, sem ferramenta necessária | **Chamada única com structured outputs** |
| Gestor de Mídia | Precisa ler dados da conta, histórico de campanha e tier antes de planejar | **Tool Runner com ferramentas somente-leitura** |

Montar um loop agêntico completo onde uma chamada estruturada resolve é overengineering — custa mais, é mais lento e é mais difícil de avaliar.

**Descartados explicitamente:**
- **Managed Agents** — Anthropic hospedaria o loop e um sandbox por sessão. Não precisamos de sandbox, e o compute já está resolvido no Hostinger (ADR-0001).
- **Claude Agent SDK** — é o Claude Code empacotado como biblioteca, voltado a agente de código com acesso a filesystem. Produto errado para o problema.
- **Loop manual** — o Tool Runner já entrega o ciclo com hooks de aprovação e interceptação de erro; escrever o loop à mão não agrega.

### 2. O agente nunca executa ação — ele emite intenção

O agente produz **intenções de ação** estruturadas. Quem as executa é o nosso código, depois de passar pelo `autonomy-policy` (contrato em `SPEC.md` §5.3) e pelos guardrails de Ads (ADR-0003).

Consequência deliberada: as ferramentas expostas ao modelo são **somente-leitura**. O modelo não tem, em nenhum momento, capacidade técnica de gastar dinheiro do cliente. A separação é arquitetural, não uma instrução no prompt — instrução em prompt não é controle de segurança.

> **O ADR-0010 não mexe nisto, e vale dizer por quê.** Ele amplia o que executa
> sem operador, não o que o modelo pode chamar. Mesmo no nível 2 — cliente
> pede, agente executa — quem chama a API de anúncio continua sendo o nosso
> código, depois do motor de autonomia. O que o modelo produz ali é a
> **interpretação do pedido em diff**, que é saída estruturada, não escrita.

### 3. Modelo e parâmetros

**`claude-opus-5`** para ambos os agentes.

> **Emenda de 11/10/2026: `claude-opus-5-5`.** Mesma família, 20% mais barato na entrada e na saída e 60% mais barato na leitura de cache. Duas diferenças de uso: o raciocínio interno não desliga — a profundidade é só pelo `effort`, cujo padrão no 5.5 é `medium`, e por isso cada agente fixa o seu —, e forçar ferramenta (`tool_choice` `any`/`tool`) dá 400, o que não afeta nada aqui. A conversa no WhatsApp, que este ADR não previa, roda com `effort: 'low'`; o Estrategista mantém `high`. Voltar ao Opus 5 é mudar `packages/agents/src/modelo.ts`.

É julgamento estratégico de marketing com dinheiro real do cliente na ponta — é exatamente onde capacidade importa. Rebaixar por custo é decisão a ser tomada com dado de avaliação na mão, não por antecipação.

| Parâmetro | Valor | Motivo |
|---|---|---|
| `thinking` | `{type: "adaptive"}` | Planejamento estratégico é raciocínio de múltiplos passos. No Opus 5 já é o padrão |
| `output_config.effort` | `high` | Sobe para `xhigh` se a avaliação mostrar ganho que justifique |
| `output_config.format` | Structured output | O plano é consumido por máquina e por humano; JSON validado por schema |
| Streaming | Sim | Saídas longas; evita timeout de request |
| `fallbacks` | `"default"` com beta `server-side-fallback-2026-07-01` | Opus 5 pode retornar `stop_reason: "refusal"`. Sem fallback, o cliente veria falha silenciosa |

**`budget_tokens` não é usado** — foi removido e retorna 400 no Opus 5. Profundidade é controlada por `effort`.

**Tratamento obrigatório de `stop_reason`:** verificar antes de ler `content`. Uma recusa retorna HTTP 200, não exceção — tratar como sucesso é bug silencioso.

### 4. Base de conhecimento versionada em arquivo

`packages/agents/knowledge/`, em Git. Histórico e rollback pelo próprio versionamento. RAG fica como ponto de extensão, fora do MVP — não há volume que o justifique ainda.

### 5. Prompt caching como decisão de arquitetura, não otimização tardia

O prompt de sistema e a base de conhecimento são **idênticos entre todos os clientes**; só o contexto do negócio varia. Isso é o formato ideal para cache de prefixo.

Ordem obrigatória de montagem: `tools` → `system` + base de conhecimento (estável, com breakpoint de cache) → contexto do cliente (volátil, depois do breakpoint).

Inverter essa ordem invalida o cache a cada cliente e multiplica o custo de input. **Verificação:** `usage.cache_read_input_tokens` acima de zero em execuções repetidas; zero significa que existe um invalidador silencioso.

### 6. Avaliação antes de produção

Cada agente tem AI-SPEC com plano de avaliação, produzido por `gsd-ai-integration-phase` antes da implementação. Agente que influencia gasto de mídia sem avaliação é risco não gerenciado.

Dimensões mínimas: aderência ao contexto do negócio, viabilidade do plano dentro da verba informada, ausência de recomendação fora de escopo (não sugerir canal que não operamos), e disparo correto do gatilho de upsell por tier.

### 7. Batch API para o que não é interativo

Execuções não sensíveis a latência — reprocessamento, avaliação em lote, geração agendada — vão pela Batch API, a 50% do custo. Geração disparada pelo cliente permanece síncrona.

## Consequências

### Positivas
- O modelo não tem capacidade técnica de gastar dinheiro do cliente
- Estrutura mais simples, mais barata e mais fácil de avaliar que um loop agêntico
- Cache de prefixo derruba o custo dominante (base de conhecimento repetida)
- Trocar de modelo é mudança de configuração, não de arquitetura

### Negativas e riscos

**Risco 1 — Custo por plano gerado.** Opus 5 custa US$5/1M de input e US$25/1M de output. A ordem de grandeza é de centavos de real por plano, e o cache reduz o input repetido — mas **isso precisa ser medido, não estimado.** Instrumentar `usage` desde a primeira execução.

**Risco 2 — Recusa do modelo** em conteúdo de marketing legítimo mas sensível (saúde, estética, financeiro — segmentos reais da base). Mitigado pelo `fallbacks`, e a taxa de recusa entra como métrica de avaliação.

**Risco 3 — Qualidade do plano depende da qualidade do contexto de onboarding.** Contexto raso gera plano genérico. Endereçado no `business-context` (Fase 1), que é onde o problema realmente mora.

**Risco 4 — Sem RAG, a base de conhecimento cresce dentro do prompt.** Aceitável no MVP; o gatilho para RAG é a base ultrapassar o que cabe com folga no prefixo cacheado.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Managed Agents | Sandbox hospedado que não usamos; compute já resolvido no ADR-0001 |
| Claude Agent SDK | Harness de agente de código com filesystem — produto errado |
| Loop agêntico manual | Complexidade sem ganho; Tool Runner cobre com hooks |
| Agente com ferramentas de escrita direta em Ads | Dá ao modelo capacidade de gastar dinheiro do cliente. Inaceitável — a separação intenção/execução é o principal controle de segurança do produto |
| Modelo mais barato desde o início | Decisão de custo sem dado de avaliação. Reavaliar com evals rodando |
| Um único agente fazendo as duas funções | Perde a aprovação do cliente entre estratégia e mídia, que é ponto de confiança do modelo de negócio |
