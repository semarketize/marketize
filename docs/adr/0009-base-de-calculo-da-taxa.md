# ADR-0009 — Base de cálculo da taxa de gestão

**Status:** Aceito · **Data:** 24/09/2026
**Resolve:** Q6 (PRD §11.1) · **Emenda a:** ADR-0006 (Risco 2)

## Contexto

O MND (seção 4) diz: *"O cliente primeiro paga à plataforma de mídia e só depois
o sistema calcula a taxa e gera para pagamento; as campanhas só são de fato
subidas após o pagamento da nossa taxa ser confirmado."*

A frase admite três leituras, registradas no PRD §11.1 como **Q6**: taxa sobre o
**valor aportado** na conta de anúncio, sobre o **orçamento planejado** declarado,
ou sobre o **spend realizado**. A escolha muda o modelo de dados, o momento da
cobrança e a máquina de estado da campanha, e por isso a Q6 é bloqueante das
Fases 7 e 8.

Enquanto ela ficou aberta, a interface construiu a leitura mais simples sem
declará-la: o assistente de campanha calcula a taxa sobre o número que a pessoa
digita, com a faixa fixa em 20% no código. É a opção B — a que o próprio PRD
chama de **burlável** por depender de valor informado pelo cliente.

Duas coisas forçaram a decisão agora:

1. **A assimetria ficou visível na tela.** O rodapé da memória de cálculo diz que
   a verba é cobrada pela plataforma *conforme a campanha roda*. Ou seja: a Meta
   cobra o que rodou e a Marketize cobra o que foi planejado. Cliente que declara
   R$ 200 e gasta R$ 120 pagou 30% sobre o planejado e **50% sobre o realizado**.
2. **O ADR-0006 depende da resposta.** O Risco 2 registra que um agente que cria
   campanha sozinho aumenta a base de cálculo da própria receita da Marketize, e
   que a mitigação muda conforme a base escolhida.

## Decisão

### 1. Pré-pago sobre a verba declarada

A taxa é calculada sobre a verba que o cliente declara para o ciclo e **cobrada
integralmente antes de a campanha subir**, por cartão ou PIX avulso. Sem
assinatura, sem recorrência, sem meio de pagamento em custódia.

O argumento é o de serviço prestado: a estratégia foi escrita, a campanha foi
montada e o custo já existiu no momento em que a gestão aconteceu — não no
momento em que a verba é consumida. Gasto menor que o declarado não desfaz o
trabalho feito.

O efeito colateral é grande e vale nomear: **a exposição a inadimplência vai a
zero.** Some da Fase 7 a escada de retentativa, o cartão tokenizado, a régua de
cobrança, a suspensão por falta de pagamento e a reconciliação de ciclo.

### 2. O teto imposto por API é o que salva o invariante

O invariante do projeto diz que a taxa nunca é calculada a partir de valor
informado pelo cliente. Cobrar sobre o declarado parece violá-lo, e não viola —
porque o declarado deixa de ser uma afirmação em que confiamos e vira **um
contrato que nós impomos**:

```
cliente declara R$ 2.000
  → taxa da faixa, paga antes
  → webhook server-side confirma
  → NÓS gravamos teto de R$ 2.000 na conta de anúncio, via API de Ads
  → lemos o teto de volta e conferimos
  → só então a campanha sobe
```

O número é verificado por API porque **nós o escrevemos e o lemos de volta**. O
RF-34 e o ADR-0003 já exigiam teto de gasto verificado antes de qualquer escrita;
aqui ele ganha a segunda função de tornar a base de cálculo inviolável.

Com o teto valendo, não existe declarar pouco e gastar muito. A única folga que
sobra é o degrau da própria tabela do MND, tratado no §5.

### 3. A faixa vem do acumulado do ciclo, não da campanha

A tabela do MND é sobre **investimento mensal**. Aplicá-la por campanha
produziria o absurdo de três campanhas de R$ 700 no mesmo mês pagarem 30% cada,
quando somadas colocam a conta em R$ 2.100 e na faixa de 20%.

Então a faixa é do ciclo, e **cruzar um degrau vale retroativamente**:

| Declaração | Acumulado | Faixa | Devido no ciclo | Já pago | A cobrar |
|---|---|---|---|---|---|
| R$ 100 | R$ 100 | 30% | R$ 30 | — | R$ 30 |
| R$ 1.800 | R$ 1.900 | 30% | R$ 570 | R$ 30 | R$ 540 |
| R$ 100 | R$ 2.000 | **20%** | R$ 400 | R$ 570 | **R$ 0** |

A terceira campanha sai sem taxa e ainda gera R$ 170 de excesso. **A faixa nunca
piora dentro do ciclo** — o acumulado só sobe.

**Ciclo é mês calendário**, não 30 dias móveis: o MND fala em investimento
mensal, a tela de cobranças já organiza por competência, e ciclo móvel por conta
tornaria "este mês" uma frase diferente para cada cliente.

### 4. Verba sem taxa

Verba declarada que não chegou a rodar volta como **verba**, não como dinheiro.
Duas origens, um único saldo:

- **Sobra do ciclo.** Declarou R$ 2.000, rodou R$ 1.800 → R$ 200 de verba com a
  gestão já paga.
- **Excesso por melhora de faixa.** O excesso do §3 dividido pela faixa nova:
  R$ 170 ÷ 20% = R$ 850.

**A conversão é exata, não é cortesia.** No exemplo acima: R$ 570 pagos sobre
R$ 2.850 de verba gerenciada é 20% cravado — a faixa correta. Nenhum lado perde,
e é isso que permite dizer ao cliente que ele não está sendo compensado, está
sendo acertado.

Regras do saldo:

| | |
|---|---|
| Consumo | **Antes de qualquer cobrança nova.** Invariante do projeto |
| Peso na faixa | Conta para o acumulado, **não** para o devido |
| Validade | **90 dias** a partir da apuração, com a data visível na tela |
| Encerramento de conta | **Não devolve.** Ver Risco 1 |

O nome de produto é **"verba sem taxa"**, não "saldo" nem "crédito". Os dois
últimos sugerem dinheiro em custódia; o que existe é verba com a gestão já paga —
que é também o que sustenta a validade e o não-reembolso.

### 5. O incentivo de faixa, e sua regra ética

A tabela do MND tem degraus, e degrau cria **zona morta**: faixa de investimento
onde declarar mais paga menos taxa em valor absoluto.

| Faixa | % | Zona morta abaixo do piso |
|---|---|---|
| < R$ 2.000 | 30% | — |
| R$ 2.000–9.999 | 20% | **R$ 1.333,34 a R$ 1.999,99** |
| R$ 10.000–99.999 | 15% | R$ 7.500,01 a R$ 9.999,99 |
| R$ 100.000–999.999 | 10% | R$ 66.666,68 a R$ 99.999,99 |

R$ 1.800 a 30% custa R$ 540. R$ 2.000 a 20% custa R$ 400. **Investir R$ 200 a
mais devolve R$ 140** — e no limite, R$ 1.999 a 30% custa R$ 599,70, então
investir R$ 1,00 a mais devolve R$ 199,70.

A interface mostra isso. E a regra que a governa é invariante do projeto:

> **O incentivo só aparece quando a conta fecha a favor do cliente.** Abaixo do
> ponto de virada, investir mais custa mais — e sugerir ali seria a Marketize
> empurrando despesa que rende a ela.

A regra mora em `incentivoDeFaixa` (`packages/core/src/taxa/`), numa função só,
para não depender de cada tela lembrar dela. Ela devolve `undefined` fora das
zonas, e há teste cobrindo exatamente os valores abaixo do ponto de virada.

### 6. Reembolso existe num caso só: campanha que nunca sobe

Se a plataforma recusa a campanha, o serviço não foi prestado e o dinheiro volta
integralmente. Depois que a campanha está no ar, não volta.

Sem essa ressalva, a regra do §4 alcançaria um caso indefensável — pagar na
segunda, ter a campanha recusada na terça e não receber nada de volta.

### 7. Onde o cálculo mora

`packages/core/src/taxa/`, não em `packages/fixtures`. O pacote de fixtures
declara no próprio índice que será apagado quando a origem real existir; este
cálculo é o contrato de dinheiro do produto e precisa rodar igual na tela e no
servidor. Cálculo de dinheiro duplicado entre as duas pontas é como elas passam
a discordar sobre quanto alguém deve.

Tudo em **centavos inteiros**, faixa em **pontos-base**. O invariante diz dinheiro
nunca em float, e percentual aplicado a reais fracionários é exatamente onde o
float entra.

## Consequências

### Positivas

- **Inadimplência estruturalmente impossível.** Não há serviço entregue antes do
  pagamento, então não há o que cobrar depois.
- **A faixa é conhecida no ato da cobrança.** Some a necessidade de faixa por mês
  anterior, de cobrança provisória e de reconciliação no fechamento.
- **A Q1 fica mais fácil.** Cobrança avulsa com PIX e cartão é o caso mais simples
  que existe, e não exige tokenização nem Pix Automático.
- **O Risco 2 do ADR-0006 se resolve sozinho.** Com verba pré-paga, o agente só
  aloca verba que o cliente já declarou e já pagou — decide *onde* o dinheiro vai,
  nunca *quanto*. O conflito de interesse desaparece sem restrição adicional, e a
  criação autônoma fica liberada. O envelope do ADR-0006 §3 (≤20% por campanha,
  ≤40% no mês) passa a ter denominador explícito: **a verba taxada do ciclo**.
- **O incentivo alinha os dois lados.** Quando ele aparece, o cliente paga menos
  taxa e investe mais mídia — e a Marketize gerencia mais verba. Não é escolha
  entre ética e receita.

### Negativas e riscos

**Risco 1 — Saldo não devolvido no encerramento.** Cliente que fecha a conta com
verba sem taxa perde o saldo. A decisão é do Marco, tomada depois de eu sinalizar
que é o tipo de cláusula que vira reclamação pública e disputa de cartão.

Duas atenuações reais, e elas precisam estar no contrato e na tela, não só aqui:
a validade de 90 dias limita muito o valor em jogo, e a ressalva do §6 tira o caso
pior. O que sustenta a posição é o enquadramento: a taxa remunera a gestão, que
foi prestada; a verba sem taxa é cortesia com validade declarada, não depósito.

**Risco 2 — Cliente que estica o saldo.** Quem declara R$ 10.000, gasta R$ 1.000 e
queima o resto devagar consome serviço mensal contra um pagamento único. Contido
pela validade de 90 dias, que é a razão de ela existir. Não há taxa mínima
mensal — a promessa "no mês em que você não investir, não há taxa" já está escrita
no produto e fica de pé.

**Risco 3 — O incentivo custa receita no ato.** Mover um cliente de R$ 1.800 para
R$ 2.000 rende R$ 140 a menos naquele ciclo. É o preço da honestidade e está
assumido: a alternativa é deixar a pessoa pagar R$ 199,70 a mais por R$ 1,00 a
menos de mídia e descobrir sozinha depois.

**Risco 4 — O cliente ainda paga sobre o que não gastou.** A verba sem taxa
suaviza, não elimina: quem declara R$ 2.000 e roda R$ 1.800 pagou R$ 400 sobre
R$ 1.800 de veiculação — 22%, não 20%. A diferença só se anula se ele usar o
saldo dentro dos 90 dias. É a consequência direta de cobrar por serviço prestado
e está aceita.

**Risco 5 — A faixa retroativa exige estado de ciclo.** A Fase 7 passa a precisar
de `ciclo`, `declaracao` e `saldo` persistidos, e de cobrança idempotente por
webhook sobre esse estado. É mais do que a Fase 7 originalmente previa, e menos
do que qualquer variante pós-paga exigiria.
