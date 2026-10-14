# ADR-0019 — Os modelos passam pelo OpenRouter, e cada tarefa usa o seu

**Status:** Aceito · **Data:** 11/10/2026
**Emenda:** [ADR-0004](0004-orquestracao-e-modelo-dos-agentes.md) §3 (um modelo para tudo → um modelo por tarefa, através de um intermediário) · [`docs/AI-SPEC-agente.md`](../AI-SPEC-agente.md) §2
**Emendado em 12/10/2026** — a Anthropic direto sai: o produto usa só o OpenRouter. Ver a ressalva no §1.

## Contexto

O ADR-0004 fixou um modelo só, o Opus, para os dois agentes — e o argumento era bom para eles: plano estratégico é julgamento com o dinheiro do cliente na ponta. Depois apareceu um terceiro uso que o ADR não previa: **a conversa no WhatsApp**, que é de longe o de maior volume. Cada mensagem recebida é uma chamada.

Marco decidiu usar o **OpenRouter**: um serviço que dá acesso a centenas de modelos de fornecedores diferentes (Anthropic, OpenAI, Google, DeepSeek e outros) por uma chave só e uma conta só. A ideia é usar, em cada tarefa, o modelo que entrega o melhor custo-benefício para ela.

Os preços medidos em 11/10/2026 na lista pública do OpenRouter, em dólar por milhão de tokens (um token é mais ou menos três quartos de uma palavra):

| Modelo | Entrada | Saída | Entrada já em cache |
|---|---|---|---|
| `anthropic/claude-opus-5.5` | 4,00 | 20,00 | 0,20 |
| `anthropic/claude-sonnet-5.5` | 2,00 | 10,00 | 0,10 |
| `anthropic/claude-haiku-5.5` | 0,10 | 0,50 | 0,01 |
| `openai/gpt-6-luna` | 0,10 | 0,50 | 0,01 |
| `google/gemini-3.8-flash` | 0,75 | 3,75 | 0,075 |
| `deepseek/deepseek-v4.1-flash` | 0,30 | 1,20 | 0,006 |

A diferença entre o topo e a base é de **quarenta vezes**. Para a conversa, isso é a diferença entre R$ 0,10 e R$ 0,003 por resposta.

## Decisão

### 1. Uma porta, dois adaptadores

O código já tinha uma porta para o modelo (`packages/agents/src/porta.ts`): os agentes pedem "responda isto neste formato" sem saber quem responde. Entra um segundo adaptador, `openrouter.ts`, ao lado do `anthropic.ts`.

**Qual vale é decidido pelo ambiente:** com `OPENROUTER_API_KEY`, o OpenRouter; senão, com `ANTHROPIC_API_KEY`, a Anthropic direto; sem nenhuma, as frases fixas. Trocar de um para o outro é trocar uma variável, sem tocar no código.

> **Ressalva de 12/10/2026.** O Marco decidiu que o produto usa **só o OpenRouter**. A chave da Anthropic direto deixa de existir no ambiente e saiu do `.env.example`: sem `OPENROUTER_API_KEY`, o WhatsApp responde com as frases fixas, e não há segunda opção. O que sai é o caminho direto, não o fornecedor — os modelos da Anthropic continuam sendo os padrões, chamados pelo OpenRouter. O custo dessa escolha: se o OpenRouter inteiro cair, o agente volta às frases fixas até ele voltar; a lista `models` cobre a falha de um modelo, não a do intermediário. O código ainda tem o caminho antigo (`anthropic.ts`, o desvio em `ambiente.ts` e o SDK em `packages/agents`), e a remoção está na lista de lançamento do `tasks/todo.md`.

### 2. O modelo de cada tarefa

| Tarefa | Modelo | Reserva | Por quê |
|---|---|---|---|
| Conversa no WhatsApp | `anthropic/claude-haiku-5.5` | `openai/gpt-6-luna` | Volume alto, pede rapidez, e conversa não ganha com modelo grande. É onde está o dinheiro |
| Estrategista | `anthropic/claude-opus-5.5` | `anthropic/claude-sonnet-5.5` | Um plano por cliente; o custo é de centavos e o erro custa a verba dele |
| Gestor de Mídia | `anthropic/claude-opus-5.5` | `anthropic/claude-sonnet-5.5` | Mesmo raciocínio: decide onde o dinheiro vai |
| Juiz da avaliação | `anthropic/claude-opus-5.5` | — | Juiz mais fraco que o avaliado não serve de régua |

**Cada linha é uma variável de ambiente** (`MODELO_CONVERSA`, `MODELO_ESTRATEGISTA`, `MODELO_GESTOR_DE_MIDIA`) com o valor da tabela como padrão. Trocar o modelo de uma tarefa não exige deploy de código — exige rodar a avaliação antes.

A **reserva** é o segundo modelo da lista que o OpenRouter tenta quando o primeiro falha — erro, sobrecarga, limite de uso ou recusa por moderação. Cobra-se o modelo que respondeu. É o substituto do `fallbacks: 'default'` da Anthropic, que só existe na API dela.

### 3. Três condições para um modelo entrar

1. **Suporta saída estruturada** — o formato da resposta é garantido pelo fornecedor, não pedido por favor. Toda chamada vai com `require_parameters: true`, que faz o OpenRouter só mandar o pedido para quem cumpre.
2. **O fornecedor não guarda nem treina com a conversa.** Toda chamada vai com `data_collection: 'deny'`. Sem isso, o OpenRouter pode escolher fornecedor que armazena o que a pessoa escreveu e treina modelo com ela — e a conversa tem dado pessoal (LGPD).
3. **Passa na avaliação** (`pnpm --filter @marketize/agents avaliar`). É a regra que o ADR-0004 já tinha: rebaixar modelo por custo é decisão com dado na mão.

### 4. O cache continua valendo

O prompt estável (regras e base de conhecimento) é igual para todo mundo, e fica em cache. Nos modelos da Anthropic isso é pedido explicitamente, com a marca `cache_control` no fim do trecho estável — o mesmo desenho do ADR-0004 §5. Nos da OpenAI, Google e DeepSeek, o cache é automático.

## Consequências

### Positivas

- A conversa fica cerca de 30 vezes mais barata, e ela é o maior volume.
- Trocar o modelo de uma tarefa vira configuração com avaliação, não reescrita.
- Uma conta, uma fatura, para todos os fornecedores.

### Negativas e riscos

**Risco 1 — Um intermediário a mais.** O OpenRouter fica entre nós e o fornecedor: se ele cair, cai tudo. Contido pelo andaime — sem modelo, o WhatsApp responde com as frases fixas e nunca fica em silêncio.

**Risco 2 — Taxa de 5,5% na compra de créditos** (por cartão). Não há margem sobre o preço dos modelos. Na escala do MVP, é irrelevante perto da economia na conversa.

**Risco 3 — Mais um operador de dado pessoal na cadeia da LGPD.** A política de privacidade precisa nomear o processamento por IA e os operadores (OpenRouter e o fornecedor do modelo). Mitigado pelo `data_collection: 'deny'`.

**Risco 4 — O Haiku na conversa não foi avaliado ainda.** Ele é a escolha padrão por preço e por ser da mesma família do Opus, mas só vai para produção depois de passar no conjunto de referência. Se não passar, o próximo candidato é o `claude-sonnet-5.5`, ainda vinte vezes mais barato que o Opus na saída.

**Risco 5 — Os controles de raciocínio mudam de nome.** O `effort` da Anthropic vira `reasoning.effort` no OpenRouter, que traduz para cada fornecedor. O comportamento pode variar entre modelos — mais um motivo para a avaliação por modelo.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Anthropic direto, um modelo por tarefa | Funciona e tem menos um intermediário — ficou como segundo adaptador até 12/10/2026, quando saiu (ressalva no §1). Perde a liberdade de usar modelo de outro fornecedor quando ele for o melhor para a tarefa |
| Opus em tudo (o ADR-0004 como estava) | A conversa custaria 30 vezes mais, e conversa não ganha com modelo grande |
| Roteamento automático do OpenRouter (`openrouter/auto`) | O modelo mudaria sem a gente saber, e cada modelo novo passa pela avaliação antes. Escolha explícita por tarefa |
| Modelo mais barato em tudo, inclusive no plano | O plano decide onde vai o dinheiro do cliente; economizar centavos ali é o lugar errado |

---

## Emenda de 14/10/2026 — a régua é o custo medido, não o preço de tabela

**O que apareceu.** Com o crédito e a chave certos, a avaliação rodou pela primeira vez contra os modelos de verdade, e trouxe duas surpresas.

**O Haiku nunca respondeu uma conversa.** O `models` do OpenRouter é lista de tentativa, e a Anthropic estava sendo pulada em toda chamada: quem atendia era a reserva, o `openai/gpt-6-luna`. A causa é o **esquema de saída inteiro** da conversa — com três dos quatro blocos (`resposta`, `intencao`, `briefing` **ou** `campanha`) o pedido vai para o Haiku; com os quatro juntos, o OpenRouter deixa de considerar a Anthropic. O Risco 4 desta ADR dizia que o Haiku ainda não tinha sido avaliado; o que não se sabia é que ele também nunca tinha sido *alcançado*, e a lista de reserva escondeu isso por semanas.

**O preço de tabela mentiu nas três comparações.** Medido por resposta, com o mesmo conjunto de referência:

| Tarefa | Modelo | Tabela (entrada/saída por milhão) | **Medido por chamada** | Latência | Reprovações |
|---|---|---|---|---|---|
| conversa | `openai/gpt-6-luna` | US$ 0,10 / 0,50 | **US$ 0,000136** | 5,2 s | 5 |
| conversa | `openai/gpt-5-nano` | US$ 0,05 / 0,40 | US$ 0,000288 | 6,6 s | mais erros de intenção |
| conversa | `google/gemini-2.5-flash-lite` | US$ 0,10 / 0,40 | US$ 0,000650 | 5,8 s | as piores |
| estrategista | `anthropic/claude-opus-5.5` | US$ 4 / 20 | ~US$ 0,031 | — | referência |
| estrategista | `openai/gpt-5-mini` | US$ 0,25 / 2,00 | US$ 0,008493 | 40,5 s | 2 em `cabe_na_verba` |
| estrategista | `google/gemini-2.5-flash` | US$ 0,30 / 2,50 | US$ 0,004874 | 13,4 s | as piores |

O `gpt-5-nano` tem metade do preço de entrada do `gpt-6-luna` e saiu **duas vezes mais caro** por resposta: é modelo de raciocínio, e o raciocínio é cobrado como saída. O `gemini-2.5-flash-lite` saiu **cinco vezes mais caro** por outro motivo — não leu um único token de cache, enquanto os outros dois leem os ~2,5 mil tokens do prompt estável a preço reduzido em toda chamada. O cache e o raciocínio decidem a conta; a tabela de preço não.

**A regra, daqui em diante.** Trocar o modelo de uma tarefa exige a avaliação rodada antes e depois, e a comparação é por **custo medido por chamada**, não por preço de tabela. Entre os que passam, ganha o mais barato. Um modelo que erra mais não é barato: na conversa, errar a intenção manda link de cadastro para quem só perguntou o preço.

**O que muda agora:**

- **`conversa`: `openai/gpt-6-luna`**, que já era quem respondia, agora dito em voz alta. A reserva passa a ser `google/gemini-2.5-flash-lite`, de outro fornecedor — reserva da mesma família que o principal pulado não é rede de segurança nenhuma.
- **`estrategista` e `gestor_de_midia` continuam no Opus.** O `gpt-5-mini` foi 3,6 vezes mais barato, mas **se avaliou a si mesmo**: o juiz da avaliação usava o modelo da tarefa sob teste. Corrigido na mesma data — o juiz agora tem modelo próprio e fixo (`MODELO_JUIZ`, padrão `anthropic/claude-opus-5.5`) e fica **fora** da conta de custo da rodada, que passa a medir só o modelo em teste. A troca do Estrategista volta à mesa com o juiz independente.
- **O Haiku na conversa só volta à mesa se o esquema encolher.** Enquanto o esquema tiver os quatro blocos, pedir Anthropic na conversa é pedir o que não vai ser servido.
