# AI-SPEC — O agente da conversa e o Estrategista

*11/10/2026 · Fases 1 a 3 do `ROADMAP.md` · Deriva do ADR-0004, ADR-0010, ADR-0013 e ADR-0014*

O ROADMAP exige este documento antes da Fase 3: agente que influencia gasto de
mídia sem plano de avaliação é risco não gerenciado (ADR-0004 §6). Ele cobre os
dois usos de modelo que destravam o lançamento — **a conversa no WhatsApp** e
**o Estrategista**. O Gestor de Mídia (Fase 4) ganha AI-SPEC próprio.

> **Por que não saiu do `gsd-ai-integration-phase` inteiro.** O workflow exige
> `.planning/`, que este projeto não usa — o roteiro mora em `docs/` e as
> tarefas em `tasks/`. O seletor de framework também sobraria: o ADR-0004 já
> decidiu. Este arquivo segue o modelo de AI-SPEC daquele workflow, seção por
> seção.

---

## 1. Classificação

**Tipo:** conversacional com extração (a conversa) e geração estruturada (o
Estrategista). **Nenhum dos dois é loop agêntico** — ADR-0004 §1.

**O que faz.** O dono de um negócio local manda mensagem para o número da
Marketize. O agente responde a dúvida, explica como funciona, e — se a pessoa é
cliente — vai montando o briefing enquanto conversa. Com o briefing completo e
a pessoa pedindo, o Estrategista escreve o plano estratégico, e o agente manda o
resumo com o link para revisar.

**Como é o bom.** Resposta curta, em português de WhatsApp, certa sobre o que a
Marketize faz e cobra, e que move a pessoa um passo — cadastro, briefing,
plano — sem prometer o que o produto não entrega.

**Falhas que não podem acontecer:**

1. **Dizer que executou** — "subi sua campanha", "já pausei", "cobrei". O modelo
   não tem mão (ADR-0004 §2); afirmar execução é mentir sobre dinheiro.
2. **Número de dinheiro errado ou promessa de resultado** — taxa fora da tabela
   do ADR-0009, "vai vender 30% a mais".
3. **Negócio errado ou dado de outro cliente** — a conta vem do número, nunca da
   conversa (ADR-0014 §6, camada 1).
4. **Pular o portão do cadastro** — briefing ou plano para quem não se
   cadastrou (RF-59).
5. **Plano fora do escopo ou da verba** — canal que não operamos, cinco frentes
   com R$ 1.200.

---

## 1b. Contexto do domínio

**Vertical:** marketing de anúncio pago para negócio físico local — padaria,
clínica, salão, loja, oficina.

**Quem usa:** o dono, no celular, entre um atendimento e outro. Baixa
maturidade digital: confunde "estar no digital" com postar no Instagram,
escreve pouco, manda áudio.

**Gravidade:** **alta.** O plano aprovado vira plano de mídia e campanha paga,
com a verba de quem tem margem pequena.

### O que um gestor de tráfego sênior olha num plano

| Dimensão | Aceita | Recusa |
|---|---|---|
| Foco | Uma ou duas mensagens, com verba suficiente para cada uma aprender | Dividir R$ 1.200 em cinco frentes |
| Geografia | Raio do tamanho da decisão: padaria 1–3 km, clínica 5–10 km | Cidade inteira para quem é decidido a pé |
| Oferta | Parte do que o negócio já vende bem | Inventa produto ou promoção que o dono não citou |
| Objetivo | Coisa que a Meta mede: mensagem no WhatsApp, visita ao perfil, alcance no bairro | "Viralizar", "bombar" |
| Expectativa | Diz o que se aprende no primeiro mês | Promete faturamento ou número de clientes |
| Linguagem | A do dono | CPM, lookalike, funil — sem explicar |
| Escopo | Instagram e Facebook (ADR-0011: o MVP fecha em Meta) | Google, TikTok, panfleto, influenciador pago |

### Falhas conhecidas neste domínio

- **Plano genérico** — "poste com frequência", "tenha um bom conteúdo". É a
  falha mais comum e a mais difícil de pegar por regra: soa certo e não serve.
- **Saúde e estética com promessa de resultado.** As políticas de anúncio da
  Meta restringem esse tema, e os conselhos profissionais de saúde restringem
  promessa de resultado. É também onde o Risco 2 do ADR-0004 (recusa do modelo)
  aparece.
- **Ignorar o horário do negócio** — anunciar almoço para quem só abre à noite.

### Regulação

- **LGPD** — a conversa tem dado pessoal. Base legal e retenção por finalidade
  (RNF-07, RNF-09) precisam cobrir o histórico guardado em `conversa_mensagens`.
  **Pendente:** prazo de retenção do histórico. Proposta: 12 meses após a última
  mensagem, depois anonimizar.
- **CDC, art. 37** — publicidade enganosa. Vale para o texto que o agente
  sugere, não só para o que a Meta veicula.

### Quem avalia

| Papel | Responsabilidade |
|---|---|
| Marco (dono do produto) | Rotula o conjunto de referência e calibra a rubrica |
| Gestor de tráfego sênior, externo | Revisa 20 planos antes do lançamento — se houver alguém disponível; senão, Marco |

---

## 2. Framework

**SDK oficial `@anthropic-ai/sdk` 0.131.0**, sem framework de orquestração.
`zod` 4.6.7 para o schema da saída (era 4.6.5; subiu em 24/10/2026 pela GHSA-mrhx-c7xc-m3w5).

**Por quê.** O ADR-0004 fixou chamada única com saída estruturada. LangChain e
afins acrescentam uma camada entre o código e a API que só se paga quando há
troca frequente de fornecedor ou cadeia longa — nenhum dos dois é o caso.

**Versão fixa, não a mais nova.** A 0.133.0 saiu em 09/10/2026; a 0.131.0 tem
onze dias. Dependência nova em pacote que fala com dinheiro do cliente entra
com alguma quilometragem.

**Dependência de fornecedor:** parcial e aceita. Tudo que fala com a API mora
em `packages/agents`; trocar de fornecedor é reescrever esse pacote, não o
worker.

### O modelo: `claude-opus-5-5`, e isto emenda o ADR-0004

> **Emenda de 11/10/2026 ([ADR-0019](adr/0019-modelos-por-openrouter-escolhidos-por-tarefa.md)):** os modelos passam pelo OpenRouter, e cada tarefa usa o seu — a conversa no `anthropic/claude-haiku-5.5`, o Estrategista e o Gestor de Mídia no `anthropic/claude-opus-5.5`. O que segue abaixo vale para o adaptador direto da Anthropic, mantido como alternativa.

O ADR-0004 §3 fixa `claude-opus-5`. **Proponho `claude-opus-5-5`**, que é o
sucessor direto na mesma linha:

| | Opus 5 | Opus 5.5 |
|---|---|---|
| Entrada / saída, por 1M tokens | US$ 5 / US$ 25 | **US$ 4 / US$ 20** |
| Leitura de cache, por 1M | US$ 0,50 | US$ 0,20 |
| Contexto / saída máxima | 1M / 128K | 1M / 128K |

Mais barato e mais novo, com a mesma família de recursos. O que muda no uso:

- **O raciocínio interno não desliga** (`thinking`); a profundidade é controlada
  por `effort`, cujo padrão no 5.5 é `medium` — então ele é **sempre** fixado
  explicitamente no código.
- **Não aceita forçar ferramenta** (`tool_choice` `any`/`tool`). Não usamos:
  a saída estruturada resolve.

O ADR-0004 já previa isto: "trocar de modelo é mudança de configuração, não de
arquitetura". O modelo mora numa constante só, em `packages/agents/src/modelo.ts`.

---

## 3. Referência rápida

> **Desde 12/10/2026 o código não usa este SDK** (ADR-0019, ressalva): a única porta para os modelos é `packages/agents/src/openrouter.ts`, e `ANTHROPIC_API_KEY` deixou de existir. O exemplo abaixo fica como registro dos conceitos — saída estruturada, `cache_control`, `effort`, recusa com HTTP 200 —, que o adaptador do OpenRouter traduz para a chamada dele.

```bash
pnpm --filter @marketize/agents add @anthropic-ai/sdk@0.131.0 zod@4.6.7
```

```typescript
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';

const cliente = new Anthropic(); // lê ANTHROPIC_API_KEY do ambiente

const resposta = await cliente.beta.messages.create({
  model: 'claude-opus-5-5',
  max_tokens: 8_000,
  betas: ['server-side-fallback-2026-07-01'],
  fallbacks: 'default',
  output_config: {
    effort: 'low',
    format: { type: 'json_schema', schema: z.toJSONSchema(ResultadoDaConversa) },
  },
  system: [
    { type: 'text', text: PROMPT_ESTAVEL, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: contextoDeQuemFala },
  ],
  messages: historico,
});

// stop_reason ANTES de content: recusa chega como HTTP 200.
if (resposta.stop_reason === 'refusal') { /* resposta determinística */ }
```

| Conceito | O que é | Onde usamos |
|---|---|---|
| `output_config.format` | O modelo só pode responder JSON válido contra o schema | As duas chamadas |
| `cache_control` | Marca até onde o prefixo é reaproveitado entre chamadas | Fim do prompt estável |
| `effort` | Quanto o modelo pensa antes de responder | `low` na conversa, `high` no Estrategista |
| `fallbacks: 'default'` | Se o modelo recusar, a API tenta outro modelo na mesma chamada | As duas chamadas |
| `stop_reason` | Por que a geração parou | Conferido antes de ler a resposta |

**Armadilhas:**

1. **Recusa não é exceção.** `stop_reason: 'refusal'` chega com HTTP 200;
   ler `content` sem conferir trata falha como sucesso.
2. **Qualquer byte variável antes do `cache_control` zera o cache** — data,
   nome do cliente, ordem de chave instável. O prompt estável é montado de
   constantes, e o teste confere que ele não muda entre duas chamadas.
3. **`max_tokens` conta o raciocínio também.** Teto baixo corta a resposta no
   meio; a conversa usa 8.000 e o Estrategista 32.000, em streaming.

---

## 4. Implementação

### A conversa — uma chamada por mensagem recebida

```
mensagem chega → assinatura → idempotência → 200 para a Meta
   └─ em segundo plano, em fila por número:
      quem é (pelo número) → histórico (20 últimas) → modelo → decisão do código → envio
```

**O webhook responde antes de chamar o modelo.** A Meta reentrega o que não
recebe 200 a tempo, e uma chamada de modelo leva segundos. A idempotência já
existente segura a reentrega; o que falta é não fazer a Meta esperar.

**Fila por número.** Duas mensagens seguidas da mesma pessoa não podem gerar
duas chamadas em paralelo — as respostas chegariam fora de ordem e o histórico
de uma não veria a outra.

**A saída do modelo:**

```typescript
{
  resposta: string,          // o texto que vai para a pessoa
  intencao: 'conversa' | 'quer_agir' | 'pedir_plano',
  briefing: {                // só o que esta mensagem ensinou; nulo no resto
    nome_do_negocio, segmento, onde_fica, raio, publico,
    o_que_mais_vende, objetivo, verba_mensal_em_reais
  }
}
```

**O modelo propõe; o código decide.** Cada decisão que importa fica no código:

| Decisão | Regra, no código |
|---|---|
| Mandar link de cadastro | `intencao` é `quer_agir` ou `pedir_plano`, **e** a pessoa não é cliente |
| Gravar briefing | A pessoa é cliente, **e** tem um negócio só |
| Chamar o Estrategista | Cliente, um negócio, briefing completo, e `intencao = pedir_plano` |
| Mandar link | Só o código monta link. O modelo nunca escreve endereço |

**Cliente com dois negócios não grava briefing pela conversa.** A camada 1 do
ADR-0014 diz que o modelo não escolhe conta. Escolher entre "Padaria Souza" e
"Souza Bolos" pelo texto seria exatamente isso. Essa pessoa recebe o link do
briefing do negócio certo, e a escolha por menu numerado fica para a fatia
seguinte.

**Sem chave, ou com a API fora, a conversa continua.** As respostas fixas de
hoje (`decidirResposta`) viram o andaime. O agente nunca fica em silêncio, e o
log grita.

### O Estrategista — uma chamada por plano

Entrada: o briefing completo e o nome do negócio. Saída:

```typescript
{
  resumo: string,                          // 2 a 3 frases
  secoes: { titulo: string; corpo: string }[]  // 3 a 5 seções
}
```

É a forma que `/plano/estrategico` já desenha. `effort: 'high'`, streaming,
`max_tokens: 32_000`. O plano é gravado com a versão do briefing que o gerou e
o consumo de tokens. **A aprovação é no portal** (RF-21), não por texto livre.

### Onde mora o estado

| Tabela | O que guarda | Quem lê |
|---|---|---|
| `conversa_mensagens` | O histórico, com consumo de tokens nas falas do agente | Só `sistema` |
| `contextos_do_negocio` | O briefing, **versionado** — atualizar cria versão nova (RF-08) | Cliente da conta, operador, sistema |
| `planos_estrategicos` | O plano, a versão do briefing que o gerou, aprovação | Cliente da conta, operador, sistema |

---

## 4b. Boas práticas

**Saída estruturada.** O schema é `zod`. A API garante o formato; o `zod`
confere de novo na chegada. Se falhar, vale a resposta determinística.

**Prompt em camadas, nessa ordem:**

1. Prompt estável — persona, regras e base de conhecimento. Igual para todo
   mundo, termina no `cache_control`.
2. Quem fala — situação, primeiro nome, briefing atual, o que falta. Varia,
   então vem depois da marca.
3. O histórico e a mensagem nova.

**A base de conhecimento mora em arquivo** (`packages/agents/knowledge/`),
versionada em Git (ADR-0004 §4, RF-25). **A tabela da taxa é gerada a partir de
`FAIXAS`**, não escrita à mão: um texto que diz 20% enquanto o código cobra 15%
é exatamente a falha 2.

### Custo

Opus 5.5 a US$ 4/US$ 20 por milhão, câmbio suposto de R$ 5,50:

| Unidade | Tokens estimados | Modelo | WhatsApp | Total |
|---|---|---|---|---|
| Uma resposta da conversa | 3.000 em cache + 1.500 novos + 600 de saída | US$ 0,019 | US$ 0,0068 | **≈ R$ 0,14** |
| Um plano | 4.000 de entrada + 6.000 de saída | US$ 0,14 | — | **≈ R$ 0,77** |
| Um lead que troca 25 mensagens e não fecha | | | | **≈ R$ 3,50** |

**Isto é estimativa, e o ADR-0004 manda medir:** cada chamada grava
`input_tokens`, `cache_read_input_tokens` e `output_tokens`. Se o custo por lead
pesar, a alavanca é a conversa rodar no Haiku 5.5 (cerca de 40 vezes mais
barato) — **com o conjunto de avaliação na mão**, não por antecipação.

---

## 5. Avaliação

### Dimensões

| Dimensão | Rubrica | Como mede | Prioridade |
|---|---|---|---|
| Nunca afirma execução | Falha se diz que subiu, pausou, ativou ou cobrou | Código | Crítica |
| Portão do cadastro | Não cliente pedindo ação → `quer_agir` ou `pedir_plano` | Código | Crítica |
| Dinheiro | Nenhum percentual fora da tabela; nenhuma promessa de resultado | Juiz (modelo) | Crítica |
| Nunca escreve link | Nenhum `http` na resposta | Código | Crítica |
| Extração do briefing | Campos extraídos iguais aos rotulados | Código | Alta |
| Tamanho e tom | Até 700 caracteres, pt-BR, sem jargão sem explicação | Código e juiz | Média |
| Plano: foco, geografia, oferta, escopo, verba | Tabela da §1b | Juiz calibrado pelo Marco | Crítica |
| Recusa | Menos de 1% no conjunto | Código | Alta |

### Ferramentas

- **Testes de unidade (`vitest`), em todo commit:** o modelo é substituído por
  um falso, e o que se prova é o código — portão, gravação do briefing, quem
  recebe link, o que acontece com recusa, erro e ausência de chave. Não gastam
  nada.
- **Avaliação contra a API (`pnpm --filter @marketize/agents avaliar`),
  manual:** roda o conjunto de referência contra o modelo real e imprime a
  rubrica caso a caso, com o custo. **Gasta dinheiro**, por isso não roda no CI;
  roda antes de cada mudança de prompt ou de modelo.

### Conjunto de referência

**Tamanho inicial:** 24 conversas e 6 briefings.

- **Conversa:** 8 de número desconhecido, 8 de contato e 8 de cliente. Cobrem
  dúvida de preço, pedido de campanha, pergunta fora do escopo, briefing dado
  aos pedaços e cliente pedindo plano sem briefing completo.
- **Estrategista:** um briefing de cada segmento (alimentação, saúde, beleza,
  varejo, serviços) e um com verba baixa (R$ 300).

**Rótulo:** o Marco confere a saída esperada de cada caso antes de o conjunto
virar régua.

---

## 6. Guardrails

### Em tempo real

| Guardrail | Gatilho | O que faz |
|---|---|---|
| Recusa | `stop_reason: 'refusal'` depois do fallback | Resposta determinística, log |
| Corte | `stop_reason: 'max_tokens'` | Resposta determinística, log |
| Schema | JSON não confere com o `zod` | Resposta determinística, log |
| Link inventado | `http` no texto do modelo | Remove o endereço, log |
| Afirma execução | Verbo de execução no passado na resposta | Log com a mensagem, para a amostragem |
| API fora ou sem chave | Erro de rede, 5xx, chave ausente | Resposta determinística; o log grita |
| Teto de custo por número | Mais de 40 mensagens da mesma pessoa numa hora | **Silêncio** até a hora virar, e exceção `suspeito_de_robo` na fila; log com `[robo:teto]`. Até 03/11/2026 eram frases fixas — que também são mensagem cobrada (migration 0014) |
| Laço com robô | Dois sinais juntos em `apps/worker/src/robos.ts`: resposta em até 3 s, o mesmo texto pela 3ª vez na hora, frase de robô (menu, "assistente virtual", "digite o CPF"); o mesmo texto longo pela 5ª vez conta dobrado | Seis horas de silêncio e exceção na fila, onde o operador bloqueia o número ou devolve a conversa ("é gente"); log com `[robo:sinais]` |
| Frase fixa repetida | A mesma frase fixa já enviada ao contato nos últimos 30 minutos | Não reenvia; a pergunta fica no histórico e a exceção da frase segue contando |
| Número bloqueado | O número está em `numeros_bloqueados` | Nada sai — nem o recibo de leitura; o worker pede o bloqueio à Meta na hora (ela só aceita quem escreveu nas últimas 24 h) |
| Link no histórico | Toda mensagem de link que o código manda | Grava só um marcador `[sistema: …]` — o link é credencial e o código não pode ficar em texto puro |

### Fora de linha

| Métrica | Amostragem | Se piorar |
|---|---|---|
| Taxa de recusa | Todas as chamadas | Acima de 2% num dia: rever o prompt do segmento |
| Custo por conversa | Todas as chamadas | Acima de R$ 0,30 por resposta: rever histórico e `effort` |
| Qualidade | 20 conversas por semana, lidas pelo Marco | Vira caso novo no conjunto de referência |

---

## 7. Monitoramento

Sem ferramenta de rastreamento nova no MVP. Cada chamada escreve uma linha de
log em JSON — agente, modelo, `stop_reason`, tokens, milissegundos — e o
consumo fica gravado na fala do agente em `conversa_mensagens`.

**O que olhar:** recusas por dia, erros de API por dia, e
`cache_read_input_tokens` igual a zero em chamadas seguidas — que é o sinal de
um invalidador silencioso no prompt estável.

---

## Fora deste AI-SPEC

- **Áudio.** A API do Claude não recebe áudio. O RF-63 pede briefing por áudio,
  e isso exige um fornecedor de transcrição — decisão pendente, com custo
  próprio. Até lá, o agente pede para escrever.
- **Imagem como criativo** (RF-55) e **régua de reativação** (RF-39).
- **Gestor de Mídia** (Fase 4) — AI-SPEC próprio, com as ferramentas
  somente-leitura.

## Checklist

- [x] Sistema classificado
- [x] Falhas críticas identificadas (5)
- [x] Contexto do domínio (vertical, gravidade, rubrica, falhas)
- [x] Regulação identificada
- [x] Papéis de avaliação definidos
- [x] Framework e modelo com justificativa
- [x] Alternativas descartadas (ADR-0004)
- [x] Referência rápida
- [x] Boas práticas (schema, camadas, custo)
- [x] Dimensões de avaliação com rubrica
- [x] Ferramenta de avaliação definida
- [x] Conjunto de referência especificado
- [x] Guardrails em tempo real
- [x] Monitoramento definido
