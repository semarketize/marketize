# ADR-0010 — Autonomia em três níveis: quem decide, quem executa

**Status:** Aceito · **Data:** 25/09/2026
**Emenda a:** ADR-0004 (§2, consequência) e ADR-0006 (§1 e §2)
**Consequência:** reescreve o invariante de `alterar_publico` e `trocar_criativo` no `CLAUDE.md`

## Contexto

A proposta de valor da Marketize é uma **agência operada por agentes**. O
cliente diz o que quer, o agente executa, e a operação **supervisiona** em vez
de despachar fila. O gestor existe para ver o que está acontecendo e agir no
que é crítico — não para aprovar pedido a pedido.

A arquitetura já comporta isso. O `autonomy_policy` (SPEC §5.3) decide entre
`auto`, `requer_aprovacao_humana` e `bloqueado`, e o `fluxo-e-navegacao.md` §6
declara a métrica do F4 como **"sem toque humano > 30%"**. O que estava
conservador era a política, não o desenho.

Duas coisas travavam a operação autônoma:

**1. Duas das seis coisas que o cliente pode pedir eram inelegíveis a `auto`.**
O modal de pedido oferece seis tipos. Cruzando com a política: pausar e
retomar já eram automáticos, verba era automática por conta, e **trocar
criativo e mudar público eram bloqueados por invariante** — o motor recusava
até a configuração que tentasse ligá-los. São exatamente os dois pedidos mais
frequentes depois de a campanha estar no ar.

**2. A interface prometia menos autonomia do que o produto já tinha.** O modal
dizia "resposta em menos de 4 horas úteis" para **tudo**, inclusive para
pausar — que a política resolvia sozinha em segundos. O cliente não tinha como
perceber a diferença entre o que a máquina resolve e o que a fila resolve, e o
§6 do fluxo aponta essa percepção como o que define se ele confia nas duas.

## A distinção que o modelo anterior não fazia

O invariante do ADR-0006 existe para impedir **a máquina de decidir sozinha**
sobre o dinheiro de outra pessoa. Ele não foi escrito para impedir **o cliente
de decidir sobre o próprio dinheiro**.

Os dois casos caíam no mesmo balde. Quando o cliente pedia "troca a foto do
anúncio", um operador aprovava — estava aprovando a decisão do cliente, sobre
o dinheiro do cliente, com a informação que o cliente já tinha. O operador ali
não era um controle de risco; era uma fila.

Separar quem **decide** de quem **executa** faz aparecer um nível que não
existia.

## Decisão

### 1. Três níveis de autonomia

| Nível | Quem decide | Quem executa | Operador no caminho |
|---|---|---|---|
| **1 — Agente** | O agente | Nosso código, dentro do envelope | Não |
| **2 — Cliente** | O cliente | O agente, na hora | Não |
| **3 — Exceção** | Operador | Depois de aprovar | Sim |

O nível 1 é o ADR-0006 e **não muda**: o agente continua sem poder mexer em
público ou criativo por iniciativa própria. O nível 2 é novo. O nível 3 é o
que sobra.

### 2. O nível 2: o pedido do cliente é aprovação humana

`trocar_criativo` e `alterar_publico` passam a ser elegíveis a execução
imediata **quando a origem do pedido é o cliente**. O motor de autonomia ganha
a origem como parâmetro:

```ts
type Origem = 'agente' | 'cliente';

evaluate(accountId: string, action: ActionKind, origem: Origem, params: unknown): Decision
```

`alterar_publico` e `trocar_criativo` com `origem: 'agente'` continuam
**bloqueados**, e o motor continua recusando a configuração que tente
liberá-los. O invariante não foi enfraquecido — foi qualificado.

### 3. Texto livre nunca vira escrita direto: o diff é confirmado

Esta é a condição que torna o nível 2 aceitável, e ela é obrigatória.

O cliente descreve o que quer em linguagem própria — *"quero que apareça mais
para mulheres"*. O agente interpreta e devolve **a mudança concreta**, com o
estado anterior ao lado. Só depois da confirmação a escrita acontece.

```
Público atual   25–55 anos · 3 km da Savassi
Público novo    Mulheres 25–45 anos · 3 km da Savassi
```

**Por que não executar direto do texto.** Uma interpretação errada que vai para
a fila é pega por um humano; a mesma interpretação executando na hora chega à
plataforma antes de qualquer um ver. A confirmação custa um clique e transforma
"o agente entendeu errado" em "eu vi que estava errado e ajustei" — que é a
diferença entre um defeito e um fluxo.

A confirmação **não** é aprovação de operador: quem confirma é o cliente, e o
que ele confirma é a própria decisão, agora precisa.

### 4. A consequência de cada mudança aparece antes dela

Mudar o público de campanha em veiculação reinicia o aprendizado da
plataforma, e o custo por resultado costuma subir por alguns dias. Era o
operador quem avisava disso. Sem ele, o aviso vai para a tela de confirmação —
**no instante da decisão**, que é onde ele serve, e não num e-mail depois.

O ADR-0006 §7 continua valendo como descrição do risco. O que muda é quem
recebe o aviso.

### 5. Toda execução do nível 2 é desfazível por uma janela

Ação que acontece na hora precisa de volta na hora. O desfazer fica na
notificação e na linha do tempo da campanha, pelo mesmo prazo em que a
plataforma aceita reverter — e quando não aceitar, a tela diz isso antes de
confirmar, não depois.

### 6. `criar_campanha` nasce ligado, e continua desligável

O ADR-0006 §2 fixou default global `requer_aprovacao_humana`, com opt-in por
conta. Inverte: **a conta nasce com `criar_campanha: auto`** e o operador pode
desligar por conta.

O motivo é de produto: com o default anterior, a maioria das contas nasceria em
modo aprovação, e "agência operada por agentes" viraria "ferramenta de apoio ao
operador" — que é exatamente o que o ADR-0006 abriu dizendo que queria evitar.

O interruptor por conta **permanece**. Sem ele não há como conter uma conta que
deu errado, e o ADR-0006 abre reconhecendo que essa capacidade "remove o
controle mais forte que o produto tinha".

As duas evidências do ADR-0006 §9 — eval do Gestor de Mídia e histórico de
dry-runs — deixam de ser pré-requisito **por conta** e passam a ser
pré-requisito **de fase**: nenhuma conta roda com criação automática antes de a
Fase 8 fechar com as duas registradas.

### 7. A fila do gestor passa a conter só exceção

O que chega ao operador:

- Baixa confiança declarada pelo próprio agente
- Erro da API de Ads, ou criativo recusado pela plataforma
- Teto de gasto estourado, ou verba insuficiente no ciclo
- Conta bloqueada, suspensa ou com pendência de pagamento
- Disputa de cobrança
- Pedido do tipo "Outra coisa", que por definição não tem ação mapeada

Tudo o mais é **supervisão**: a `/` do gestor mostra o que os agentes fizeram,
em ordem, e a fila vira uma seção menor dentro dela.

### 8. A interface precisa distinguir os três níveis

Consequência direta do §6 do fluxo: se o cliente não percebe a diferença entre
"resolvido pela máquina" e "resolvido por gente", ele não confia em nenhum dos
dois. O modal de pedido para de prometer 4 horas para tudo e passa a dizer, por
tipo, o que vai acontecer — e quando a resposta é "agora", ela acontece na
própria tela.

## Consequências

### Positivas

- **O produto passa a ser o que o modelo de negócio promete.** Cliente pede,
  agente faz, operação supervisiona.
- **A fila deixa de crescer com a carteira.** Aprovar pedido a pedido é custo
  linear no número de clientes; exceção não é.
- **O aviso de consequência chega melhor.** No instante da decisão, para quem
  decide, em vez de num e-mail do operador depois.
- **O invariante do nível 1 sai mais forte, não mais fraco.** Antes ele dizia
  "nunca automático"; agora diz "nunca por iniciativa do agente", que é o que
  ele sempre quis dizer e não conseguia expressar sem o parâmetro de origem.

### Negativas e riscos

**Risco 1 — A interpretação do agente vira a superfície crítica.** O diff
confirmado contém o erro se o agente entendeu errado, e o cliente pode
confirmar sem ler. É a mesma classe de risco do "clicar em sim sem ler" que o
sistema evita em outros lugares, agora num ponto onde custa dinheiro. Mitigação:
o diff mostra **o estado anterior ao lado do novo**, e não só o novo — comparar
é o que faz a pessoa ler.

**Risco 2 — Some o filtro humano contra o pedido impulsivo.** Um cliente que
troca o público toda semana destrói a performance da própria conta, e antes o
operador podia segurar. Mitigação parcial: o aviso de consequência e o
histórico na linha do tempo. Mitigação real, se o problema aparecer: limite de
frequência por ação, no mesmo formato do envelope do ADR-0006.

**Risco 3 — Conta nova nasce com criação automática ligada.** O ADR-0006 abriu
dizendo que a primeira conta a rodar com criação autônoma "deve ser escolhida,
não sorteada pela ordem de cadastro". Inverter o default contraria isso
diretamente, e a decisão é consciente: o gate passa a ser a Fase 8 inteira, não
a conta individual. Se a Fase 8 fechar sem as duas evidências do ADR-0006 §9,
**o default volta a ser desligado** — não é negociável.

**Risco 4 — Supervisão sem amostragem não descobre erro sistemático.** Com a
fila só de exceção, um agente errando de forma consistente e silenciosa só
aparece quando o cliente reclama. Foi considerada amostragem aleatória e ficou
fora por custo recorrente. Fica registrado como o primeiro lugar a olhar se a
qualidade cair.
