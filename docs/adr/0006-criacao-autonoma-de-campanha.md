# ADR-0006 — Criação autônoma de campanha no MVP

**Status:** Aceito · **Data:** 08/09/2026
**Emenda a:** ADR-0003 (§6, linha "Motor de autonomia") e ADR-0004 (§2)
**Emendado por:** ADR-0009 em 24/09/2026 (Risco 2 resolvido) e ADR-0010 em 25/09/2026 (§1 e §2)

## Contexto

O ADR-0003 e o ADR-0004 fixaram que `criar_campanha`, `alterar_publico` e
`trocar_criativo` **nunca** seriam automáticos no MVP — o motor de autonomia
deveria recusar até uma configuração que tentasse marcá-los como `auto`.

A razão registrada na época: no lançamento não existe nenhum dado de avaliação
sobre a qualidade das campanhas que o agente propõe, e criar campanha compromete
verba numa estrutura nova cujo erro só aparece dias depois.

A decisão de produto mudou. A proposta de valor da Marketize é gestão de mídia
**operada por agentes**; entregar o MVP com a ação mais valiosa da lista sempre
dependente de aprovação humana aproxima o produto de uma ferramenta de apoio ao
gestor, não de uma agência autônoma. O custo de esperar dado de avaliação foi
julgado maior que o risco, desde que o risco seja contido por envelope.

## Decisão

### 1. `criar_campanha` passa a admitir `auto`

O motor de autonomia deixa de recusar a configuração. `criar_campanha` vira
configurável por conta, como `ajuste_orcamento` já era.

`alterar_publico` e `trocar_criativo` **permanecem inelegíveis a `auto`** — o
motor continua recusando a configuração. Ver §7 para a resolução da tensão que
isso cria.

> **Emenda do ADR-0010 (25/09/2026).** A frase acima continua valendo para
> ação de **iniciativa do agente**, que é o que ela sempre quis dizer. O que o
> ADR-0010 acrescenta é o parâmetro que faltava para dizer isso com precisão:
> a **origem**. Quando quem pede é o cliente, as duas ações executam na hora,
> depois de ele confirmar o diff — porque a decisão é dele, sobre o dinheiro
> dele. Com `origem: 'agente'` seguem bloqueadas, e o motor segue recusando a
> configuração que tente liberá-las.

### 2. Não é liberação global: é opt-in por conta

~~O default global permanece `requer_aprovacao_humana`.~~ A capacidade existe
desde o lançamento e é ligada por conta, pelo operador, no painel do gestor.

~~O motivo de não ser ligada para todos por padrão: a primeira conta a rodar
com criação autônoma deve ser escolhida, não sorteada pela ordem de cadastro.~~
Ligar por conta é uma linha de configuração — se a intenção for ligar para todo
mundo no dia 1, é uma decisão de operação, não de engenharia.

> **Emenda do ADR-0010 (25/09/2026): o default inverteu.** A conta nasce com
> `criar_campanha: auto`, e o operador pode desligar. Com o default anterior a
> maioria das contas nasceria em modo aprovação, e "agência operada por
> agentes" viraria "ferramenta de apoio ao operador" — que é o que a abertura
> deste ADR diz querer evitar.
>
> **O interruptor por conta permanece**, e é o que o §9 abaixo continua
> protegendo. O que mudou de lugar foi o gate: as duas evidências do §9 deixam
> de ser pré-requisito por conta e passam a ser pré-requisito **de fase** — se
> a Fase 8 fechar sem elas, o default volta a ser desligado.

### 3. Envelope de verba, não teto por campanha

O guardrail existente ("teto de gasto verificado antes da chamada") protege
*gasto*, não *estrutura*. Com criação autônoma o modo de falha muda: o agente
cria seis campanhas medianas, cada uma dentro do teto, e o conjunto consome a
verba do mês. Teto por chamada não vê isso.

Contrato do envelope, verificado **antes** da chamada de criação:

| Limite | Valor | Natureza |
|---|---|---|
| Orçamento de uma campanha criada automaticamente | ≤ **20%** da verba mensal aprovada da conta | Percentual, escala com o cliente |
| Soma de todas as campanhas auto-criadas no mês corrente | ≤ **40%** da verba mensal aprovada | Percentual |
| Campanhas auto-criadas por conta | ≤ **2 por semana**, ≤ **5 por mês** | Absoluto |

Consequência deliberada do teto de 40%: a maioria da verba permanece, a qualquer
momento, em campanhas que passaram por aprovação humana em algum ponto.

> Os três números acima são calibráveis e precisam de confirmação do Marco antes
> da Fase 8. Estão aqui como default defensável, não como valor validado.

### 4. Campanha auto-criada nasce com prazo

Toda campanha criada automaticamente carrega data de término obrigatória, teto de
**14 dias**. Não existe campanha auto-criada rodando por tempo indeterminado.

Renovar exige aprovação humana ou critério de performance explícito configurado
na conta. Isso limita o dano no eixo que o teto de verba não cobre: campanha
ruim que ninguém olhou.

### 5. Dry-run comparado é bloqueante, não informativo

O ADR-0003 já exige dry-run antes do modo real. Para criação autônoma o dry-run
sobe de aviso para gate: o resultado da simulação é comparado com a intenção
emitida pelo agente, e divergência **bloqueia** a execução e cai na fila de
aprovação. Não gera alerta para alguém ler depois.

### 6. Criativo aprovado é pré-requisito

Os agentes são text-only e não geram imagem (ADR-0004). Criação autônoma só
executa se já existir criativo aprovado na biblioteca da conta.

Conta no tier grátis sem criativo disponível **não** cria campanha
automaticamente — dispara o gatilho de upsell existente. Isso não é uma restrição
nova: cai naturalmente do escopo já definido dos agentes.

### 7. Resolução da tensão com `alterar_publico`

Criar campanha implica escolher público e criativo. Manter `alterar_publico`
travado enquanto `criar_campanha` é livre parece incoerente à primeira leitura.
Não é, e a distinção precisa estar escrita para não ser "corrigida" depois:

- **Campanha nova** é contida por construção — orçamento próprio, prazo de 14
  dias, dentro do envelope. Escolher público errado custa, no máximo, aquela
  campanha.
- **Alterar público de campanha em veiculação** mexe em algo que já está
  funcionando, com histórico de aprendizado da plataforma, e o estrago não é
  limitado por um orçamento separado.

Escolher público **dentro** de uma campanha nova é `criar_campanha`.
Mexer no público de campanha existente é `alterar_publico`, e continua travado.

### 8. Notificação obrigatória

Toda campanha auto-criada notifica cliente e operador no painel e por e-mail, com
a intenção do agente, o payload e o envelope consumido. O cliente pode pausar
direto da notificação.

O WhatsApp é Fase 9, posterior à Fase 8 — no lançamento da criação autônoma o
canal de notificação é painel e e-mail. Quando a Fase 9 entrar, o WhatsApp passa
a ser o canal primário, mantida a confirmação explícita antes de qualquer ação
que altere campanha.

### 9. O eval não deixa de existir — ele muda de posição

O ADR-0004 exige avaliação antes de produção. Isso não cai. O que muda é que a
avaliação deixa de ser pré-condição para *existir* a capacidade e passa a ser
pré-condição para *ligar* o opt-in numa conta.

Ligar `criar_campanha: auto` numa conta exige, registrado:
- eval do Gestor de Mídia passando na dimensão "viabilidade do plano dentro da
  verba informada"
- histórico de dry-runs comparados nessa conta, sem divergência bloqueante

## Consequências

### Positivas
- O produto entrega no MVP a promessa que o modelo de negócio faz
- Envelope + prazo + frequência limitam o dano por construção, não por confiança
  no julgamento do modelo
- A separação intenção/execução do ADR-0004 permanece intacta: o modelo continua
  sem ferramenta de escrita, continua emitindo intenção, e quem chama a Meta API
  é o nosso código depois do motor de autonomia

### Negativas e riscos

**Risco 1 — Este ADR remove o controle mais forte que o produto tinha.** Não há
como suavizar isso. Os controles compensatórios são bons, mas nenhum deles
substitui um humano olhando antes de a verba sair. O gate `gsd-secure-phase` na
Fase 8 passa a ser o gate mais importante do projeto inteiro.

**Risco 2 — Conflito de interesse com o fee.** A Marketize fatura percentual
sobre o investimento em mídia. Um agente que cria campanhas autonomamente
**aumenta a base de cálculo da própria receita da Marketize**, sem humano no
caminho. Isso é um problema de conformidade e de confiança do cliente, não só de
engenharia.

A mitigação depende inteiramente da resposta do **Q6** (base de cálculo do fee):
- Se o fee for sobre **spend realizado**, o conflito é atenuado — o cliente só
  paga sobre o que de fato foi veiculado, e o prazo de 14 dias limita a exposição
- Se o fee for sobre **orçamento planejado** ou **valor aportado**, o agente
  passa a influenciar diretamente a fatura, e a criação autônoma precisa ser
  excluída da base de cálculo até confirmação humana

**Consequência: o Q6 deixa de ser bloqueante apenas da Fase 7 e passa a ser
bloqueante também da Fase 8.** Não é possível ligar criação autônoma sem ele
respondido.

> **Resolvido em 24/09/2026 pelo ADR-0009.** A base escolhida foi a verba
> declarada, **pré-paga** — e isso fecha o conflito por um caminho que nenhuma
> das duas hipóteses acima previa.
>
> O agente não pode aumentar a base de cálculo porque a base já foi paga antes
> de ele agir. Ele aloca verba que o cliente declarou e quitou: decide **onde** o
> dinheiro vai, nunca **quanto**. Não é preciso excluir a criação autônoma da
> base, nem esperar confirmação humana para faturá-la — não há faturamento novo
> a fazer.
>
> Duas consequências diretas para esta decisão:
>
> - O envelope do §3 ganha denominador explícito: os percentuais de 20% e 40%
>   incidem sobre a **verba taxada do ciclo**, não sobre uma "verba mensal
>   aprovada" que antes não tinha definição operacional.
> - Campanha auto-criada **nunca gera cobrança**. Se não há verba taxada
>   disponível no ciclo, ela não sobe — o que dá ao envelope um teto duro que
>   não depende de o motor de autonomia contar certo.
>
> A Q6 deixa de bloquear a Fase 8.

**Risco 3 — Ordem das fases fica mais apertada.** A Fase 8 originalmente
exercitava a escrita num caminho já provado pela Fase 6 (leitura). Criação
autônoma amplia o que a Fase 8 precisa provar sem ampliar o que veio antes dela.

**Risco 4 — Percepção do cliente.** Cliente que descobre uma campanha que não
aprovou tende a reagir mal, mesmo com a campanha performando.

Atenuante real, que vale registrar: a criação autônoma acontece **dentro de um
plano de mídia que o cliente já aprovou** (RF-13 e RF-21). O que a autonomia
dispensa é a conferência do operador campanha a campanha — não o aceite do
cliente sobre a estratégia e a verba. O cliente não descobre uma campanha vinda
do nada; descobre a execução de um plano que ele assinou.

Ainda assim, depende de o onboarding deixar explícito no aceite que a execução é
autônoma dentro do plano. Endereçado pela notificação do §8 (RF-43).

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Manter o ADR-0003/0004 e graduar depois com dado | Recomendação técnica original. Descartada por decisão de produto: adia a promessa central do modelo de negócio para depois do lançamento |
| Liberar os três (`criar_campanha`, `alterar_publico`, `trocar_criativo`) | Amplia a superfície sem necessidade. Criar campanha é o que entrega valor; alterar campanha em veiculação é risco sem contrapartida no MVP |
| Liberar para todas as contas por padrão | A primeira conta a rodar autônoma deve ser escolhida. Opt-in é uma linha de config, não uma barreira |
| Criação autônoma sem prazo de 14 dias | Teto de verba não cobre campanha ruim que ninguém olhou. O prazo é o que fecha esse eixo |
