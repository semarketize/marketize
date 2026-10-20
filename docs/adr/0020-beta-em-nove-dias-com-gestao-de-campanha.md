# ADR-0020 — O beta sai em nove dias, e o agente já gerencia a campanha

**Status:** Aceito · **Data:** 11/10/2026 · **Lançamento do beta:** até 20/10/2026
**Emenda:** `ROADMAP.md` (Fases 4, 5 e 7 entram no beta, enxutas) · [ADR-0003](0003-integracao-ads.md) §8 (dois apps da Meta; como o cliente conecta) · [ADR-0004](0004-orquestracao-e-modelo-dos-agentes.md) §1 (o Gestor de Mídia sem tool runner) · [ADR-0006](0006-criacao-autonoma-de-campanha.md) e [ADR-0010](0010-autonomia-em-tres-niveis.md) (no beta, só o nível 2) · [ADR-0009](0009-base-de-calculo-da-taxa.md) §2 (como o teto é gravado)

## Emenda de 11/10/2026, depois da conversa com o Marco

O fluxo abaixo, no §1, passava pelo plano estratégico e pelo plano de mídia aprovados no portal. **O beta fica mais curto, e acontece inteiro no WhatsApp:**

```
a pessoa pede a campanha no WhatsApp, por texto ou por voz
  → o agente pergunta o que falta e monta a proposta seguindo as diretrizes do Marco:
    objetivo, verba, duração, onde, e o criativo (post do Instagram ou foto mandada na conversa)
  → o código manda a proposta nomeando o negócio, e "responda SIM para subir"
  → SIM → teto gravado e lido de volta → campanha, conjunto e anúncio criados e ligados
  → o agente avisa no WhatsApp
```

É o nível 2 do ADR-0010 com o diff confirmado: **o texto livre não sobe nada**; quem sobe é o "SIM" a uma proposta que o código montou e mostrou. O Estrategista e o plano de mídia continuam existindo, fora do caminho crítico.

Decisões que entram com a emenda:

1. **Conta de teste isenta de taxa.** O primeiro usuário do beta é o próprio Marco, sem pagamento. A isenção é uma marca na conta (`accounts.isenta_de_taxa`) que **só o operador ou o sistema gravam**, e cada mudança dela vai para o `audit_log`. A conta isenta não paga, mas **continua com o teto**: o teto protege o dinheiro de quem testa.
2. **Campanha contínua: o mês é pago antes, e renova.** Exemplo: R$ 10 por dia → R$ 300 no mês → taxa sobre R$ 300, paga antes. No fim do mês, o agente oferece a renovação. Para gastar mais no meio do mês, paga-se só o complemento, com a faixa recalculada pelo total do mês (o cálculo de `packages/core/src/taxa` já faz isso). É o ADR-0009, aplicado ao ciclo.
3. **O teto passa a ser por campanha** — *recomendação, aguardando o Marco*: cada campanha nasce com orçamento total igual à verba paga e término no fim do ciclo. Na renovação ou no complemento, o sistema aumenta o total e estende a data. Não mexe nos anúncios que o cliente roda sozinho na mesma conta. Uma leitura diária do gasto detecta quem aumentou o orçamento por fora, no Gerenciador de Anúncios.
4. **Mensagem de voz entra no beta.** A transcrição é feita por um modelo Gemini pelo próprio OpenRouter (`google/gemini-3.5-flash-lite`, menos de R$ 0,01 por minuto de áudio), sem fornecedor novo. O WhatsApp grava em OGG com codec Opus; o primeiro áudio real confirma que o modelo aceita.
5. **Foto mandada no WhatsApp vira anúncio** (o RF-55 entra no beta), além do post do Instagram.
6. **As diretrizes de campanha são do Marco**: o que o agente analisa, o que escolhe, o que desliga e o que não pode fazer. Moram num arquivo próprio, `packages/agents/knowledge/diretrizes-de-campanha.ts`, editável sem mexer no resto.
7. **Parar a campanha quando o custo por resultado passar de um alvo** é o primeiro item depois do beta. A Meta mede conversas e cadastros, não clientes fechados — então o alvo é de custo por conversa.

## Contexto

Marco tem nove dias para um beta usável, e decidiu que **o agente gerencia a campanha desde o primeiro dia** — sem a fase em que a Marketize sobe campanha à mão. Em 11/10/2026 o agente conversava e escrevia o plano, mas nada falava com a API de anúncios da Meta.

Três coisas encurtam o caminho:

1. **O app de login do cliente na Meta já existe e está publicado.** É um app separado do app do WhatsApp — cada um com uma função.
2. **O app antigo da Marketize** (`Marketize App.zip`, feito no Lovable) já criava campanha, conjunto de anúncios e anúncio na Meta, lia métricas e renovava token. O código serve de referência testada contra a API real.
3. **O agente, o banco, o PIX e o WhatsApp já existem** neste repositório.

## Decisão

### 1. O que o beta faz, de ponta a ponta

```
conversa no WhatsApp → cadastro por link → briefing na conversa
  → Estrategista escreve o plano → cliente aprova no portal
  → cliente conecta a conta da Meta (login com Facebook, no portal)
  → Gestor de Mídia escreve o plano de mídia → cliente aprova
  → cliente paga a taxa por PIX → webhook confirma
  → o código grava o teto na conta de anúncio e lê de volta
  → o código cria campanha, conjunto e anúncio, e liga
  → o agente avisa no WhatsApp, nomeando o negócio
  → o agente responde "como estão meus anúncios?" com os números da Meta
```

### 2. Dois apps da Meta, e eles não se misturam

| App | Para quê | Variáveis |
|---|---|---|
| **WABA MARKETIZE** (`836703908824082`) | O número do WhatsApp: receber e mandar mensagem | `WHATSAPP_*` |
| **App de login do cliente** | O cliente entra com o Facebook dele e autoriza a Marketize a gerenciar os anúncios dele | `META_LOGIN_APP_ID`, `META_LOGIN_APP_SECRET`, `META_LOGIN_CONFIG_ID` |

**Por que separados:** cada app passa por análise própria na Meta e tem permissões próprias. Um problema num não derruba o outro — e o WhatsApp é o produto (ADR-0013, Risco 3). O app antigo usava o ID `4382828092045838` para o login; o Marco confirma se é o mesmo.

### 3. Como o cliente conecta

Em `/ativar/conectar`, o botão **"Conectar com o Facebook"** abre a janela de login da Meta. Duas formas, decididas pela configuração:

- **Com `META_LOGIN_CONFIG_ID`** (Facebook Login for Business, o que o ADR-0003 §8 pedia): a janela pede exatamente as permissões configuradas no painel da Meta, e o token devolvido pode ser de usuário de sistema, que não vence.
- **Sem ele** (login comum, o que o app antigo fazia): a janela pede a lista de permissões no próprio link, e o token vale 60 dias e é renovado antes de vencer.

Permissões pedidas: `ads_management`, `ads_read`, `business_management`, `pages_show_list`, `pages_read_engagement`, `instagram_basic`.

**O token é cifrado antes de ir para o banco** (AES-GCM, com a chave `CHAVE_DOS_TOKENS_META`, que só o servidor tem). Banco vazado não entrega acesso à conta de anúncio de ninguém — o RNF-04 pede exatamente isso.

Depois do login, o portal lista contas de anúncio, Páginas e Instagram do cliente. Com um de cada, escolhe sozinho; com mais, pergunta. **Instagram sem Página é detectado ali** (ADR-0012), antes de qualquer pagamento.

### 4. O Gestor de Mídia não usa tool runner no beta

O ADR-0004 previa o Gestor de Mídia num loop com ferramentas somente-leitura, chamando a API para ler a conta. No beta, **o código lê antes e entrega os dados prontos** — os posts do Instagram, a moeda da conta, a verba — e o modelo escreve o plano numa chamada só, com saída estruturada.

O que importa no ADR-0004 continua: **o modelo não tem nenhuma capacidade de escrita.** Ferramentas somente-leitura viram dados somente-leitura. Fica mais barato, mais rápido e mais fácil de avaliar, e o tool runner volta quando os dados não couberem mais no contexto.

### 5. No beta, só o nível 2: o cliente decide, o código executa

O cliente **aprova o plano de mídia e paga a taxa** — essa é a decisão dele, e é ela que autoriza a criação da campanha. O motor de autonomia do ADR-0010 continua valendo, mas no beta só o nível 2 está ligado.

**Fica desligado no beta:**

- **Campanha criada por iniciativa do agente** (nível 1, o envelope do ADR-0006). O próprio ADR-0006 §9 condiciona a ligar só com avaliação e histórico de dry-runs, e o beta não terá os dois.
- **Mudar público ou criativo por pedido em texto.** Exige o diff com o estado anterior e a confirmação (ADR-0010) — não cabe em nove dias.

**Fica ligado:** **pausar** uma campanha. É desfazível e não gasta dinheiro.

### 6. O teto, do jeito que o ADR-0009 manda

Antes de criar qualquer coisa:

```
lê o gasto acumulado da conta (amount_spent) e a moeda
  → grava spend_cap = verba declarada, zerando o acumulado (spend_cap_action=reset)
  → lê o spend_cap de volta
  → se não confere, PARA — nada é criado, e o operador é avisado
```

E a campanha nasce com **orçamento total igual à verba declarada** e **data de término**, o que dá uma segunda trava, desta vez no nível da campanha.

**O risco que isso cria, e que a tela precisa dizer:** o limite de gasto da conta vale para a conta inteira. Se o cliente rodar anúncios por conta própria na mesma conta, eles param quando o limite for atingido. Para o público do beta — quem nunca anunciou ou só impulsionou post —, isso é aceitável. A tela de conexão avisa.

A documentação da Meta é contraditória sobre a unidade do `spend_cap` (centavos na leitura, reais na escrita). A conferência aceita as duas formas, e o primeiro teste contra uma conta real confirma qual vale (T0.2).

### 7. Criar campanha sem duplicar

Cada criação nasce de um pedido de campanha pago (`pedidos_de_campanha`), e o pedido é a chave: o registro da campanha é gravado **antes** da primeira chamada à Meta, e cada id que a Meta devolve é gravado em seguida. Se o processo cair no meio, a retomada continua de onde parou, em vez de criar uma segunda campanha.

**Interruptor de emergência:** `ESCRITA_EM_ADS=desligada` no ambiente para toda criação e alteração, imediatamente. E cada conta tem o seu, para o operador.

### 8. O que vem do app antigo

| Do app antigo | Destino |
|---|---|
| Sequência campanha → conjunto → criativo → anúncio, e o mapa de objetivos | **Reaproveitado**, reescrito em `packages/ads` |
| Tratamento de erro de token vencido e de limite de uso da Meta | **Reaproveitado** |
| Troca e renovação do token de longa duração | **Reaproveitado** |
| Cifra do token (AES-GCM) | **Reaproveitado** |
| Piso de verba por objetivo (`meta-ads-budget.ts`) | **Reaproveitado** como regra do Gestor de Mídia |
| Base de conhecimento de tráfego pago (`knowledge-ads.ts`, `knowledge-local-business.ts`) | **Reaproveitada** como base do Gestor de Mídia, revisada |
| Modelos de mensagem aprovados `meta_ads_resultado_diario`, `meta_ads_orcamento_quase_esgotado`, `pagamento_pendente` | **Reaproveitados** — já aprovados na Meta |
| `instagram_actor_id` no criativo | **Descartado**: a Meta desativou em 09/09/2025. Vai `instagram_user_id` com `page_id` |
| Criar campanha sem teto lido de volta e sem chave de idempotência | **Descartado**: fere os invariantes do dinheiro |
| Funções do Supabase (Deno) e o resto do app (CRM, cursos, formulários) | **Fora**: outra arquitetura e outro escopo |

### 9. O que fica fora do beta

Google Ads · TikTok · campanha criada pelo agente sozinho · mudar público ou criativo por texto · criação de arte · imagem mandada no WhatsApp virando anúncio (RF-55) · áudio · cartão · painel do gestor com dado real (o operador acompanha pelo banco e pelo log) · cadastro pelo site com Google.

## Consequências

### Positivas

- O beta entrega o que o modelo de negócio promete: o agente sobe e cuida da campanha.
- O caminho mais arriscado — escrever na conta de anúncio do cliente — é exercitado já no beta, com cliente que sabe que é beta.

### Negativas e riscos

**Risco 1 — Nove dias é apertado.** A ordem de construção põe primeiro o que o cliente precisa para chegar ao anúncio no ar; o resto cai para depois do beta, nesta ordem: relatório diário, pausa pelo WhatsApp, cadastro pelo site.

**Risco 2 — As permissões do app de login.** Para gerenciar anúncios de **qualquer** pessoa, o app precisa de "Acesso Avançado" às permissões, concedido pela Meta depois de análise. Sem ele, o app só funciona para quem tem papel no app. **O plano B é legítimo para um beta fechado:** cada cliente do beta é adicionado como testador do app.

**Risco 3 — O teto vale para a conta inteira.** Descrito no §6.

**Risco 4 — Erro na conta do cliente custa dinheiro dele.** Contido pelo teto lido de volta, pelo orçamento total da campanha, pela retomada sem duplicar e pelo interruptor de emergência — e pelo `gsd-secure-phase` antes de ligar com cliente real.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Beta com campanha subida à mão pelo operador | Decisão do Marco: o agente gerencia desde o primeiro dia |
| Copiar as funções do app antigo como estão | Usam `instagram_actor_id` (morto), não gravam teto, não têm idempotência, e rodam em outra arquitetura (Deno, no Supabase) |
| Gestor de Mídia com tool runner já no beta | Mais caro e mais lento de avaliar, sem ganho enquanto os dados cabem no contexto |
| Teto só no orçamento da campanha, sem mexer no limite da conta | Mais gentil com quem já anuncia, mas o ADR-0009 §2 pede o teto na conta. Fica registrado como a revisão provável depois do beta |

## Registro de construção — 11/10/2026

O caminho da emenda está construído e testado com a Meta simulada; falta o primeiro teste contra a conta real (T0.2). O que ficou diferente do texto acima, e por quê:

1. **A isenção não é coluna de `accounts`.** O cliente tem `update` na tabela `accounts` inteira (migration 0001), e uma coluna `isenta_de_taxa` ali seria uma isenção que o próprio cliente consegue se dar. Isenção e interruptor moram em `controles_da_conta` (migration 0007), sem grant para o cliente, e cada mudança vai para o `audit_log` na mesma transação. Para marcar a conta de teste: `pnpm --filter @marketize/db isentar-conta --email <e-mail>`.
2. **O teto é o da emenda, item 3 — por campanha.** A campanha nasce com orçamento total igual à verba confirmada e data de término, e o orçamento é **lido de volta** antes de qualquer coisa ligar (`subirCampanha`); divergência para tudo. O limite de gasto da conta inteira (§6) **não** é gravado. Isso segue a recomendação do item 3, que ainda espera a confirmação do Marco.
3. **Sem cobrança, só a conta isenta sobe.** A cobrança do mês (B11) não existe ainda. Um SIM de conta não isenta recebe "falta a cobrança da taxa" e nada é escrito na Meta.
4. **Teto por campanha no beta: R$ 3.000,00 no total.** Um "3000 por dia" no lugar de "300 por mês" passaria pelo SIM de quem lê rápido. Está em `LIMITES_DA_CAMPANHA`, em `packages/core/src/campanha`, junto com os pisos por objetivo do app antigo (mensagens R$ 15, perfil R$ 10, alcance R$ 8 por dia).
5. **O SIM é conferido antes do modelo, e sem ele.** "Sim, mas muda a idade" não é SIM: vai para o modelo, que monta a proposta nova. A especificação que sobe é a gravada na proposta; nada é remontado depois do SIM. A proposta vale 12 horas.
6. **O post vira anúncio pela lista numerada.** O sistema mostra os últimos cinco posts e guarda a ordem em `conexoes_meta.posts_mostrados`; "o 2" é traduzido por essa lista, e não por uma leitura nova.

## Registro de construção — 13/10/2026 (B9, B10, B11)

A cobrança da taxa, a pausa e os resultados estão construídos e testados com a Meta e o Asaas simulados. O que ficou decidido no caminho, e por quê:

1. **A taxa é cobrada no SIM da conversa, ligada à proposta.** O SIM de quem paga reserva a proposta (`aguardando_pagamento`), cria pedido e cobrança do nosso lado antes do Asaas e manda o PIX em três mensagens (RF-62). A campanha sobe **só** quando o webhook do Asaas confirma — o único caminho por onde a campanha de quem paga sobe. Se ela não sobe, a taxa volta inteira (ADR-0009 §6).
2. **A proposta mostra a taxa antes do SIM.** A cobrança recalculada no SIM nunca sai maior: a faixa só melhora dentro do mês.
3. **O ciclo vem do banco.** As cobranças pagas do mês, em Brasília, e a verba sem taxa em `creditos_de_verba` (migration 0008), válida 90 dias a partir do mês seguinte. O portal calculava a taxa com o `CICLO_DEMO` do exemplo; corrigido.
4. **Uma cobrança aberta por conta.** Duas abertas seriam calculadas contra o mesmo ciclo, e a faixa que as duas juntas alcançariam não apareceria em nenhuma. SIM com PIX aberto manda o mesmo PIX de novo.
5. **Um cliente do Asaas por conta**, criado no primeiro pagamento com o nome e o documento do cadastro. `ASAAS_CLIENTE` deixou de existir: com um só, a segunda conta pagava no nome da primeira.
6. **Sem `ASAAS_CHAVE`, a cobrança fica desligada na conversa — não em andaime.** Um PIX de mentira mandado a um cliente de verdade é pior do que dizer que a cobrança não está ligada.
7. **Pausar, retomar e "como estão meus anúncios?" são decididos pelo código, antes do modelo**, como o SIM: a pausa não pode depender de crédito de IA. A frase vira pergunta; o comando sozinho (`PAUSAR`, `RETOMAR`) confirma. Pausar vale com o interruptor de escrita desligado; retomar, não.
8. **Os resultados são lidos da Meta na hora**, campanha por campanha, pelo id que o SIM gravou — sem varredura da conta. O que conta como resultado de cada objetivo fica a validar na primeira campanha real, como os nomes de `OBJETIVOS`.
9. **Em aberto, para o Marco:** o "Subir campanha" do portal (`/anuncios`) ainda tem o caminho antigo, que cobra um pedido que nenhum código transforma em campanha. Ele não é alcançável em produção hoje — a tela mostra o estado vazio —, mas precisa de decisão antes de a `/anuncios` ligar dado real: **o modal passa a só mandar o pedido para a conversa** (recomendação: é onde a cobrança agora acontece, e mantém um caminho só para o dinheiro), ou o pedido pago no portal passa a ser consumido pelo SIM.
10. **Fica para depois:** o aviso de renovação no fim do ciclo (precisa de modelo de mensagem aprovado na Meta, porque sai fora da janela de 24 horas) e o cartão (ADR-0018).

## Emenda — 19/10/2026: a campanha do agente tem nome padronizado na Meta

Pedido do Marco: identificar sem esforço, dentro da conta do cliente, o que foi
subido pelo nosso agente.

**O nome é a única marca que sobrevive lá.** A campanha nasce na conta de
anúncio *do cliente*, ao lado do que ele ou uma agência anterior já subiu à mão,
e a Meta não tem campo de "criado por" — nem a nossa `app_id` aparece na
listagem. Sem padrão no nome, separar o que é nosso é conferir campanha por
campanha.

O formato, nos quatro níveis que criamos (campanha, conjunto, criativo,
anúncio):

```
MKTZE - ENGAGEMENT | WHATSAPP | 2026-10-14 a 2026-10-31 | bolo de pote
```

O que ficou decidido no caminho, e por quê:

1. **O nome é montado dentro de `subirCampanha`, não por quem chama.** Um nome
   que o worker monta e passa é um nome que um caminho novo pode esquecer de
   montar. A `EspecificacaoDaCampanha` recebe só o **assunto** — "bolo de pote",
   nas palavras do cliente — e o nome estruturado é derivado ali, no único lugar
   que fala com a Graph API. Não existe caminho que suba campanha sem a marca.
2. **O objetivo e o destino saem do mapa `OBJETIVOS`**, não de uma tabela nova:
   quando o teste contra a conta real (T0.2) corrigir um objetivo, o nome
   acompanha sozinho. O prefixo `OUTCOME_` é cortado porque é igual nos três e
   não informa nada. O mapa saiu para `objetivos.ts` — `campanha.ts` e
   `nomenclatura.ts` precisam dele, e juntos num arquivo se importariam em
   círculo.
3. **Alcance diz o que otimiza, porque não manda para lugar nenhum.** O segundo
   campo é o `destination_type` da Meta (`WHATSAPP`, `INSTAGRAM_PROFILE`); o
   alcance não tem, e no lugar vai o `optimization_goal` (`REACH`).
4. **A data é ano-mês-dia, e é a de Brasília.** Ano-mês-dia é a única grafia que
   ordena certo quando o Gerenciador ordena por nome. O fuso é o mesmo cuidado
   do PIX: sem ele, campanha criada às 22h nasce com a data de amanhã no nome.
5. **Este nome não é o que o cliente lê.** Na conversa a campanha se chama só
   pelo assunto — "a campanha *bolo de pote* da *Padaria Souza*" —, e o nome do
   negócio **saiu** do nome da campanha: na Meta a conta de anúncio já é o
   negócio, e na conversa a frase que cerca o nome já o diz. Antes desta emenda
   o campo guardava "Padaria Souza · bolo de pote", e a conversa dizia "a
   campanha *Padaria Souza · bolo de pote* da *Padaria Souza*".
6. **A proposta guarda `assunto`; as de antes guardam `nome`.** A especificação
   vive em `jsonb`, e as propostas gravadas antes de hoje continuam legíveis —
   `campanhasDaConta` lê `assunto ?? nome`.
7. **O assunto é cortado em 60 caracteres, e perde barra e quebra de linha.**
   Ele vem de texto livre que o modelo extraiu da conversa; um ` | ` ali
   confundiria o separador dos campos. O nome inteiro nunca passa de 130
   caracteres.

## Registro de construção — 20/10/2026: o que o teste real ensinou sobre o público

Duas campanhas foram recusadas pela Meta na conta de teste, as duas com a
mesma mensagem: *"O raio geográfico selecionado por você não está dentro dos
limites especificados."* É o primeiro achado do T0.2 que não era nosso erro de
lógica, mas uma regra da Meta que não estava em nenhum lugar do código.

1. **Os dois jeitos de mirar um lugar têm limites diferentes, e a diferença é
   grande.** `custom_locations` (latitude e longitude) aceita **1 a 80 km**;
   `cities` (a chave de uma cidade) aceita **17 a 80 km** — 10 a 50 milhas.
   Está em parágrafos separados da *Basic Targeting*, e nós tratávamos os dois
   com a mesma régua de `LIMITES_DA_CAMPANHA` (1 a 50 km, padrão 5).
2. **O que mudou entre as campanhas que passaram e as que falharam não foi o
   raio: foi a Página.** As de 14/10 e 17/10 usaram `custom_locations`, porque
   a Página conectada tinha endereço, e ali 5 km é válido. A Página reconectada
   em 20/10 não tem endereço, a mira caiu na cidade, e o mesmo 5 km passou a
   ser ilegal. Uma condição de dado do cliente trocando o caminho do código é
   exatamente o tipo de bug que teste com dublê não pega — o dublê tinha
   endereço.
3. **O piso é aplicado em dois lugares, e cada um tem uma razão diferente.**
   Em `packages/ads`, dentro da única função que monta o público, para nenhum
   caminho novo repetir a recusa. E em `localDa`, no worker, **antes do
   resumo**: a pessoa confirma um texto, e subir 17 km depois de ela ter lido
   5 entrega um público três vezes maior do que o aprovado. A frase diz o
   porquê, porque "por que 17?" é a pergunta imediata de quem pediu 5 — e diz
   também a saída, que é pôr endereço na Página.
4. **Toda subida que falha no meio deixava lixo na conta do cliente.** A
   campanha é o primeiro passo e o conjunto vem depois; a recusa do raio
   deixava uma campanha pausada e vazia no Gerenciador de quem nem soube que
   ela nasceu — uma por tentativa, duas naquela tarde. Nada gastava, porque
   tudo nasce `PAUSED`, mas a mensagem de falha promete que nada foi mexido.
   Agora o `catch` apaga o que nasceu, **e só o que nunca ligou**: com
   `ligada` no progresso, a campanha está no ar e quem decide o destino dela é
   o cliente.
5. **O teto de 50 km de `LIMITES_DA_CAMPANHA` fica como está.** A Meta aceita
   80, mas 50 é decisão de produto para negócio local, não limite de API.

## Emenda — 20/10/2026: a recusa da Meta vira conversa, e a mira vem do briefing

Pedido do Marco, depois das duas campanhas recusadas: *"o endereço da Página não
vale muito, depende da configuração. A gente tem que levar em conta aquilo que
o cliente quer adicionar na hora de subir a campanha, e o contexto daquele
negócio, de onde ele fica. E quando der errado, identificar o erro, ver como
solucionar, e falar para o cliente: do jeito que você pediu não dá, tem que
fazer tal ajuste, aprovado? Não pode deixar o cliente com 'sua campanha não
subiu, uma equipe vai entrar em contato'."*

### A mira passa a ter três degraus, e o do meio é novo

1. **O endereço da Página**, quando ela tem um e é da cidade que o cliente
   acabou de dizer — é o único ponto que a Meta já devolveu geocodificado.
2. **O que o dono escreveu no briefing** (`ondeFica`: "Centro, Feira de
   Santana"), como `custom_locations.address_string` para a Meta geocodificar.
   Vale raio de 1 km e **não depende de configuração nenhuma na Página**, que é
   exatamente o que não se pode pressupor. O campo sempre existiu com o
   comentário "o raio de anúncio parte daqui"; só não estava ligado.
3. **A cidade inteira**, por chave. Último recurso, porque aqui o piso salta
   para 17 km e o público deixa de ser do bairro.

O degrau 2 só vale quando o briefing fala da **mesma cidade** do pedido. Um
briefing de Feira de Santana com um pedido para Salvador centraria a campanha
na cidade errada com o resumo parecendo certo — então, divergindo, manda o que
ele acabou de dizer.

### Nenhuma recusa termina a conversa

`diagnosticar`, em `packages/core/src/campanha/diagnostico.ts`, lê a frase da
Meta e escolhe entre quatro destinos. Casa **por assunto, não por código**: os
códigos da Graph API são quase todos `100` com subcódigos que mudam entre
versões, e o que vem específico e estável é a frase — em português quando a
conta é brasileira, então o reconhecimento é nos dois idiomas.

| Destino | Quando | O que acontece |
|---|---|---|
| `ajuste` | a gente sabe o que mudar (raio fora do limite, endereço não localizado) | grava **proposta nova** com a especificação corrigida e pede SIM |
| `me_diga` | sabe o que está errado, mas o valor é escolha de quem paga (verba, qual post) | o agente pergunta, e a conversa monta a proposta por onde já monta |
| `sua_vez` | é do lado dele na Meta (cartão na conta, permissão na Página) | diz o que fazer e onde, e convida a pedir de novo |
| `nao_sei` | o resto | **cita a frase da Meta** ao cliente e segue aberto |

Três decisões que sustentam isso:

1. **A contraproposta não é caminho novo.** É a mesma proposta pendente que o
   SIM já sabe subir, então o conserto não abre uma segunda porta para o
   dinheiro. A especificação gravada ganhou `cidade` em texto, porque o `local`
   resolvido — ponto, endereço ou chave — não diz de volta o nome da cidade, e
   sem ele não há o que procurar na Meta.
2. **O que mudou aparece antes do SIM, sempre.** Raio maior é público maior.
   Trocar o público de alguém em silêncio é pior do que a recusa que originou o
   conserto.
3. **Recusa que o cliente resolve não vai para a fila do operador.** É o
   ADR-0010 aplicado à falha: o que o nível 2 resolve não é exceção, e enchendo
   a fila de "raio fora do limite" ninguém vê o que importa nela. `nao_sei` e
   `teto_nao_confere` continuam abrindo exceção — o segundo porque é parada de
   segurança sobre o dinheiro do cliente, e ali a resposta certa é um humano
   conferir, não o cliente tentar de novo.

## Emenda — 20/10/2026: o lugar é escolha do cliente, e a Meta não reescreve

Pedido do Marco: *"eu posso escolher anunciar somente naquela cidade que
selecionei, e não na cidade e mais um raio. E se eu só quiser anunciar dentro de
um raio de 5 km do CEP da minha loja, tem que ter tudo isso também. E tem as
funcionalidades advantage que a Meta deixa ativas — para a gente não colocar a
localização que é para ser em um determinado local e a campanha acabar
expandindo para outras localizações."*

### Os dois botões de expansão, desligados por escrito

São duas coisas diferentes, e só uma mexe no lugar:

`targeting_automation.advantage_audience` **vale 1 por omissão desde a v23.0** —
não é que a Meta expanda se a gente pedir, é que ela expande se a gente não
disser nada. A documentação afirma que ele não expande localização (lugar é
"restrição não-negociável"), mas, ligado, **zera `age_min` e `age_max`** e prende
o máximo em 65: a faixa de idade que a pessoa confirmou no resumo deixaria de
valer, em silêncio. Já estava em 0 desde a construção; agora há teste.

`targeting_automation.individual_setting.geo` é o que mexe no lugar. É o
"alcançar pessoas interessadas nas cidades e regiões selecionadas", que entrega
o anúncio a quem **não está** ali mas demonstrou intenção de ir ou comprar,
dentro do mesmo país. Para um negócio de bairro é verba indo para outra cidade.
A Meta documenta 1 para entrar e 0 para sair, e **não documenta o padrão** —
então a gente escreve o 0. Era a suspeita do Marco, e estava certa: faltava.

### Cinco miras, e a escolha do cliente passa na frente

| Mira | Como vai para a Meta | Raio |
|---|---|---|
| ponto da Página | `custom_locations` lat/long | 1 a 80 km |
| endereço do briefing | `custom_locations` `address_string` | 1 a 80 km |
| cidade **com** raio | `cities` com `radius` | 17 a 80 km |
| cidade **e só ela** | `cities` sem `radius` | — |
| CEP | `zips` | não existe na API |

As duas últimas são novas. **Cidade sem raio é escolha, não omissão**: quem diz
"só em Feira de Santana" não quer as cidades vizinhas, e até hoje não tinha como
pedir isso. E CEP **não aceita raio** — `zips` não tem o campo —, então "5 km do
CEP da minha loja" se atende pelo endereço com raio, não pelo CEP; o CEP serve
para mirar exatamente aquela área.

Três decisões no caminho:

1. **A chave do CEP é perguntada à Meta, nunca montada.** Os exemplos da
   documentação são americanos (`US:94304`), e inventar `BR:` mais oito dígitos
   é o mesmo palpite que fez a Meta recusar duas campanhas por raio nesta mesma
   tarde. `chaveDoCep` busca e usa a chave que voltou.
2. **O que a pessoa escolheu ganha de qualquer palpite nosso.** CEP e
   cidade-e-só-ela são conferidos **antes** dos três degraus de confiança — a
   Página tem endereço preciso, mas passar na frente da escolha dela seria o
   sistema decidindo o lugar por quem já decidiu.
3. **O CEP é conferido aqui, não na Meta.** Oito dígitos, com ou sem traço;
   qualquer outra coisa viraria busca sem resultado, e o cliente leria "não
   encontrei" sem saber que o problema era o número que ele digitou.
