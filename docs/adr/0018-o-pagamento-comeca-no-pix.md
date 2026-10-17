# ADR-0018 — O pagamento começa no PIX, e o cartão espera o enquadramento

**Status:** Aceito · **Data:** 06/10/2026
**Emenda:** `ADR-0013` (o modal de subir campanha deixa de só compor mensagem e passa a cobrar) · confirma `ADR-0009` §2 sem alterá-lo · confirma a Q1 (Asaas), decidida em 24/09/2026

## Contexto

O modal de subir campanha compunha uma mensagem e não executava nada: escolhia o plano, recebia a verba, mostrava a taxa e abria o WhatsApp. O pedido foi que ele passasse a cobrar, e que o agente, ao receber a mensagem, conferisse o estado e subisse a campanha sem cobrar de novo.

Três restrições organizaram o desenho:

1. **Dentro do wizard não há redirecionamento.** A pessoa paga no modal e não sai dele.
2. **O redirecionamento existe num caso só:** quando a pessoa, na conversa, pede para pagar no cartão. Cartão não cabe numa mensagem, então o agente mandaria um link daquela cobrança.
3. **Cartão fica como "em breve"**, e o MVP segue só com PIX.

### Isto não contraria o ADR-0009 — é a sequência dele

Levantei que cobrar dentro do wizard brigaria com o invariante de que a taxa nunca sai de valor informado pelo cliente. Estava errado, e vale registrar por quê: o ADR-0009 §1 diz **"pré-paga sobre a verba declarada"**, e o §2 põe o pagamento *antes* de a campanha existir. O que o invariante exige é o **teto gravado na plataforma e lido de volta antes de a campanha subir** — e isso continua acontecendo depois, na escrita de Ads.

```
cliente declara R$ 2.000
  → taxa da faixa, paga antes          ← o wizard faz isto
  → webhook server-side confirma        ← o worker faz isto
  → gravamos o teto na conta de anúncio ← fase de escrita de Ads
  → lemos de volta e conferimos
  → só então a campanha sobe
```

## Decisão

### 1. Nem o Asaas nem o Pagar.me oferecem iframe de captura de cartão

A alternativa levantada era trocar de gateway para o Pagar.me, que ofereceria iframe. **Fui verificar, e o iframe não existe lá.**

A documentação do Pagar.me descreve o `tokenizecard.js` assim: a integradora põe os atributos `data-pagarmecheckout-element` **nos `<input>` do próprio formulário**, e o script lê esses campos do DOM e manda para a API deles com a chave pública. Não há iframe, não há hosted fields. E o checkout em modal que o Pagar.me tinha foi descontinuado — `POST /orders` com `checkout` responde `412`, e o substituto é a Payment Links API, que é página hospedada com redirecionamento. Igual à fatura do Asaas.

### 2. O PCI DSS tem quatro gatilhos, e basta um

Ele se aplica a quem **guarda, processa, transmite** *ou* **controla a página onde os dados são digitados**. A documentação do próprio Asaas lista o quarto nominalmente.

| | Página hospedada | `tokenizecard.js` no nosso form | Transparente do Asaas |
|---|---|---|---|
| Cartão toca o nosso servidor | não | **não** | sim |
| Controlamos a página da digitação | não | **sim** | sim |
| Enquadramento | SAQ A | SAQ A-EP | SAQ D |
| Varredura trimestral | sim | sim | sim |
| **Teste de intrusão anual** | **não** | **sim** | **sim** |

O `tokenizecard.js` resolve o terceiro gatilho — o cartão realmente não passa pelo nosso servidor, o que é melhor que o transparente do Asaas — mas aciona o quarto, porque os campos são nossos. E é o quarto que traz o **teste de intrusão anual**, a única linha que custa dinheiro de verdade. A varredura trimestral é serviço de prateleira e, desde 01/04/2025, o PCI v4 a exige até de quem só redireciona.

**Conclusão: nenhum dos dois gateways entrega "formulário nosso sem custo de conformidade".** Trocar de gateway pagaria o preço de reabrir a Q1 — com o `cpfCnpj` do cadastro e o `externalReference` da Fase 1 já escritos em função do Asaas — **sem comprar o que motivava a troca.**

### 3. PIX agora, cartão em breve, Asaas mantido

A restrição 2 já isola o cartão: ele é alcançado **só** por quem pede ao agente, e não está no caminho feliz de ninguém. Então "em breve" é uma frase no roteiro, não uma tela faltando.

O efeito no escopo é grande: **sem cartão não há página de checkout, nem subdomínio, nem registro de DNS, nem terceiro app, nem pergunta de PCI.** PIX não é cartão. `GET /v3/payments/{id}/pixQrCode` devolve `encodedImage` em base64 e `payload`, e renderizamos dentro do modal, com a nossa marca, sem redirecionar e sem escopo de conformidade.

### 4. O modal pergunta, o webhook decide

A pessoa não sai do modal para pagar. O modal descobre que o pagamento caiu consultando de três em três segundos uma server action que **só lê**.

Fechar o modal não perde nada: o webhook confirma de qualquer jeito e o agente avisa na conversa. Isso mantém intacto o invariante de que campanha só transiciona por webhook server-side e **nenhum caminho vem do cliente** — que no banco é literal, porque o papel `marketize_cliente` não tem `update` em `cobrancas`.

### 5. As três fases do modal, e por que não são cinco passos

O assistente deixa voltar, e voltar é o certo enquanto a pessoa só **decide**: trocar a campanha, mudar a verba, reler. Depois de o PIX existir há uma cobrança aberta do outro lado, e um botão "voltar" ali prometeria desfazer o que não se desfaz assim.

Por isso a navegação por passos cobre só a composição — o que subir, quanto investir, como pagar — e o pagamento é uma vista própria dentro do mesmo modal.

### 6. Os prazos

| Situação | Prazo |
|---|---|
| QR do PIX | 30 minutos |
| Não pago | a cobrança e a referência morrem em 30 minutos |
| Pago | a referência continua legível por 15 minutos, depois morre |
| Follow-up | o agente cobra urgência no minuto 20, **com o QR ainda vivo** |

O lembrete no minuto 20 e não no 31: um lembrete que chega depois do prazo não é lembrete, é aviso de óbito. A pessoa precisa poder agir sobre a mensagem que recebeu.

**A leitura é decidida pelo relógio, nunca pelo estado.** A primeira versão derivava isso do passo do cron, e tinha um defeito que só aparece com o agendamento atrasado: uma cobrança aberta no minuto 31 dava página genérica, e a mesma cobrança um segundo depois de o cron marcá-la `vencida` passava a revelar valor e negócio. Mesma situação, duas respostas.

### 7. A referência pública é credencial, e não é link mágico

32 bytes de CSPRNG, os mesmos 256 bits do link mágico. O que as iguala é serem bearer; o que as separa é que a referência **não troca por sessão** e é lida várias vezes enquanto a pessoa paga, ao contrário do link, que queima no primeiro uso.

Por isso ela não vive em `links_magicos` e não ganha finalidade no enum de lá. Juntar as duas é como se perde a regra de uso único de uma delas.

Hoje ela é o handle que o agente usa para achar a cobrança; na fase do cartão vira o link que ele manda.

## Consequências

**O que fica mais fácil.** O escopo do incremento caiu para o essencial — sem app novo, sem DNS, sem conformidade. E a porta de `packages/pagamento` torna a decisão do cartão respondível depois **sem tocar nos apps**.

**O que fica pendente.** Quem só tem cartão não consegue pagar. É a consequência aceita, e o passo 3 diz a verdade em vez de prometer uma saída que não existe. Instrumentar quantos param ali é o que decide a prioridade do cartão.

**O gate para o cartão entrar:** página hospedada (sem teste de intrusão) ou formulário nosso (com ele, contratado **antes**, não depois). A arquitetura não fecha a porta — ela põe a porta na parede certa, porque a nossa tela já é dona de tudo em volta do campo do cartão.

**Quando o cartão entrar, a pergunta do subdomínio volta** — e com ela o argumento que a sustenta: o cookie de sessão é host-only (`packages/auth/src/cookie.ts` não define `domain`), então uma página de pagamento alcançada por link bearer no mesmo host seria mesma origem da sessão do portal.

## Riscos

| # | Risco | O que fazemos |
|---|---|---|
| 1 | Quem só tem cartão não paga | consequência aceita; medir quantos param no passo 3 |
| 2 | Cobrar antes de a campanha existir cria dívida de reembolso | `reembolsar` na porta desde a primeira versão, com teste (ADR-0009 §6) |
| 3 | Modal fechado durante o PIX | o webhook é a fonte da verdade e avisa na conversa |
| 4 | 30 minutos é curto para quem precisa ir ao banco | o lembrete do minuto 20; expirar oferece cobrança nova em vez de erro |
| 5 | O follow-up depende de Cron que ainda não existe | função pura e testada agora; sem agendamento ela não dispara, e nada quebra |
| 6 | O crédito de verba e o ciclo ainda vêm de fixture | seam única em `calcularCobrancaDoPedido`; as tabelas `ciclos` e `creditos_de_verba` são o ADR-0009 Risco 5 |

## Alternativas descartadas

| Alternativa | Por quê |
|---|---|
| Trocar para o Pagar.me pelo iframe | O iframe não existe lá: o `tokenizecard.js` lê os `<input>` da nossa página. Reabriria a Q1 sem comprar nada |
| Checkout transparente do Asaas | O cartão passa pelo nosso back-end (SAQ D), o pior dos três enquadramentos |
| Página própria em `pagamento.semarketize.com` agora | Subdomínio **não** reduz escopo de PCI — o escopo segue os dados. E sem cartão não há o que hospedar |
| O wizard redirecionar para a página de pagamento | Mandar quem acabou de decidir para outra página é onde se perde gente. Restrição explícita |
| O modal esperar sem consultar | A pessoa ficaria olhando um relógio sem saber se caiu |
| Cobrar depois de a campanha subir | O ADR-0009 §1 já descartou: cria exposição a inadimplência, que ele levou a zero |

## Emenda de 17/10/2026 — os trinta minutos precisam de duas pernas

**O que o primeiro teste contra o sandbox mostrou.** O QR que o Asaas emite para uma cobrança do dia volta com `expirationDate` de **mais de um ano** — li 2027-10-18 numa cobrança criada hoje. O prazo de trinta minutos desta ADR era, até aqui, só nosso: a cobrança virava `vencida` no nosso banco, a proposta voltava a esperar o SIM, e **o código continuava pagável no aplicativo do banco da pessoa**.

O estrago não era teórico. `marcarPaga` casa com `estado = 'aberta'`, de propósito — é a segunda camada de idempotência do dinheiro. Um PIX pago no minuto 31 não encontrava cobrança aberta, e o webhook seguia como se fosse reentrega: **sem campanha, sem devolução e sem aviso**. A pessoa pagava e nada acontecia.

**A decisão: fechar a porta e tratar quem passar por ela.**

1. **Fechar.** Quando a passada de `rodarLembretes` expira uma cobrança, ela agora **cancela a cobrança no provedor** (`DELETE /payments/{id}`), e o QR morre junto. Por isso `ProvedorDePagamento` ganhou um sexto método, `cancelar` — o primeiro desde que o contrato foi escrito, e com a decisão atrás dele.
2. **Tratar.** Entre o minuto 30 e o cancelamento existe uma janela, e ela nunca será zero. O webhook passa a distinguir as duas causas de `marcarPaga` devolver `undefined`: cobrança **já paga** (reentrega, nada a fazer, como sempre) e cobrança **vencida ou cancelada** — e aí devolve o dinheiro, avisa a pessoa na conversa e diz como subir a campanha de novo.

**A ordem é marcar, depois estornar**, e o preço está assumido: marcar primeiro é o que impede duas entregas do mesmo pagamento devolverem duas vezes; em troca, um estorno que falhe deixa o banco dizendo `reembolsada` com o dinheiro ainda no provedor. É exatamente o caso que a exceção `taxa_a_devolver` existe para mostrar ao operador, com severidade alta — e a mensagem para o cliente muda junto: prometer "já devolvi" quando o estorno falhou faria a pessoa parar de procurar o dinheiro no momento em que ele precisa ser procurado.

**O que isto ainda depende.** A expiração mora em `rodarLembretes`, que só roda quando alguém chama `/tarefas/lembretes` — e o agendamento ainda não existe (T0.16). Sem ele, nenhuma cobrança expira, o QR de ninguém é cancelado, e o prazo de trinta minutos continua sendo texto na mensagem. **Ligar o cron é pré-requisito de cobrar cliente de verdade**, não um ajuste posterior.

## Fontes

- [Asaas — PCI DSS: quando sua aplicação entra no escopo](https://docs.asaas.com/docs/pci-dss-1)
- [Asaas — Cobranças via cartão de crédito](https://docs.asaas.com/docs/cobrancas-via-cartao-de-credito)
- [Pagar.me — Tokenizecard JS](https://docs.pagar.me/reference/pagarme-js)
- [Pagar.me — mudanças de API](https://docs.pagar.me/docs/mudan%C3%A7as-de-apis)
- [PCI DSS — SAQ A vs A-EP vs D](https://secusyasv.com/pci-dss-saq-types-explained/)
- [PCI DSS — varredura ASV trimestral para SAQ A desde 01/04/2025](https://secusyasv.com/saq-a-vs-saq-d-asv-scan-requirements/)
