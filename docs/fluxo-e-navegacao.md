# Fluxo e navegação — Marketize

*Versão 1.1 · 04/10/2026 · Deriva de `PRD.md`, `design-system.md` e ADR-0007*

> **O que mudou na 1.1** — o [ADR-0016](adr/0016-o-portal-do-cliente-numa-pagina.md)
> tirou o menu lateral do portal do cliente. **§5.1** foi substituída (o texto
> antigo fica recolhido como histórico), **§8** ganhou o arquétipo *painel
> único*, e **§12** passou a valer só para o gestor na parte de colapso de menu.
> O gestor não mudou.

## 0. Escopo e fronteira

Este documento é o contrato de **sequência e lugar**: quais telas existem, o que a pessoa veio fazer em cada uma, em que ordem elas aparecem e o que acontece quando algo falha.

O contrato de **forma** é o `design-system.md`. A fronteira é rígida e vale nos dois sentidos:

> Este documento diz o que ocupa cada região, qual é a ação primária e o que fica escondido.
> **Nunca diz um hex, um px ou um token.**

As 12 leis de UX já estão traduzidas em decisão concreta no `design-system.md` §3. Aqui elas são **aplicadas e referenciadas por linha** — nunca re-listadas. Quando uma decisão de fluxo se apoia numa lei, a linha é citada.

O "porquê" das seis escolhas estruturais está no **ADR-0007**. Este documento é a especificação que decorre delas.

**Fora de escopo:** telas de WhatsApp (é conversa, não layout — Fase 9), tema escuro, assinatura premium, multi-usuário por conta.

---

## 1. O estado da conta é a espinha dorsal

Tudo neste documento deriva daqui. O cliente não navega por menu na fase de ativação — ele navega pelo próprio estado.

| Estado | O que já aconteceu | Próxima ação canônica |
|---|---|---|
| `cadastrada` | E-mail não verificado | Verificar e-mail |
| `verificada` | Pode entrar, sem contexto | Responder o onboarding |
| `contexto_parcial` | Onboarding começado e abandonado | Retomar do passo em que parou |
| `contexto_completo` | Os 8 campos respondidos | Aguardar o plano estratégico (streaming) |
| `plano_estrategico_pronto` | Estrategista entregou | Ler e aprovar o plano |
| `plano_midia_pronto` | Gestor de Mídia entregou, fee revelado | Ler, aprovar, e ir para ativação |
| `ativando` | Plano aprovado, requisitos pendentes | Completar as 3 linhas de `/ativar` |
| `aguardando_pagamento_fee` | Requisitos completos, fee cobrado | Aguardar confirmação do webhook |
| `ativa` | Campanha no ar | Nenhuma — a home vira dashboard |

O `aguardando_pagamento_fee` é estado de primeira classe da máquina de campanha (`SPEC.md` §5.2) e **tem tela**, não é um spinner. A transição para `ativa` acontece exclusivamente por webhook server-side.

---

## 2. Job to be done por superfície

Antes de qualquer tela, uma frase por superfície. Toda decisão de navegação responde a ela.

**Cliente** — *"Descobrir qual é meu próximo passo e executá-lo sem falar com ninguém."*

**Gestor** — *"Esvaziar a fila sem errar de conta."*

A segunda frase tem duas metades e as duas importam: velocidade (a promessa de mediana < 4h úteis) e precisão de contexto (o operador enxerga todas as contas — errar de conta é o risco operacional mais caro do produto).

---

## 3. Inventário de telas — cliente

`app.semarketize.com` · rotas em `apps/cliente/app/`

| Rota | Job to be done | Componentes | Fase |
|---|---|---|---|
| `/entrar` | "Quero voltar pra onde eu estava." | `AuthForm` | 0 |
| `/criar-conta` | "Quero começar sem falar com vendedor." | `AuthForm` | 0 |
| `/verificar-email` | "Quero destravar minha conta agora." | Estado vazio com ação | 0 |
| `/comecar` | "Quero contar do meu negócio sem escrever redação." | `OnboardingStep`, medidor de progresso | 1 |
| `/` **Início** | "Quero saber qual é a única coisa que preciso fazer agora." | Slot de próximo passo · `MetricTile` · `CampaignStateBadge` | 2 |
| `/plano/estrategico` | "Quero entender o que vão fazer pelo meu negócio e decidir." | `AgentOutput`, `PlanApproval` | 4 |
| `/plano/midia` | "Quero ver onde meu dinheiro vai e quanto isso me custa." | `AgentOutput`, `PlanApproval`, `FeeBreakdown`, `UpsellPrompt` | 5 |
| `/ativar` | "Quero colocar isso no ar e saber exatamente o que falta." | 3 linhas de requisito · `AdAccountConnect` · `FileUpload` · `FeeBreakdown` | 6-7 |
| `/ativar/conectar` | "Quero autorizar sem medo de estar entregando minha conta." | Pré-enquadramento + modal Meta embutido | 6 |
| `/ativar/pagamento` | "Quero pagar e ver a campanha subir." | `FeeBreakdown`, espera de webhook | 7 |
| `/projetos` | "Quero achar aquilo que a gente fez em maio." | `CartaoDeMidia`, `Selo` | 2 |
| `/projetos/{id}` | "Quero ver tudo que saiu deste trabalho, junto." | `Metrica`, `CartaoDeMidia`, `Selo` | 2 |
| `/anuncios` | "Quero ver se está rodando e se está funcionando." | Tabela, `CampaignStateBadge`, `MetricTile` | 2 |
| `/anuncios/{id}` | "Quero entender por que essa campanha está assim." | `MetricTile`, `AgentActivityLog`, `CampaignStateBadge`, pausar | 2, 6 |
| `/configuracoes` | "Quero mexer nos meus dados, na senha ou nos avisos." | `Interruptor`, `Selo` | 1 |
| `/configuracoes/negocio` | "Quero cadastrar o que eu vendo e corrigir o que o sistema entendeu errado." | `ContextEditor`, `CartaoDeMidia`, `Selo` | 1 |
| `/configuracoes/negocio/criativos` | "Quero subir minha foto." | `FileUpload` | 2 |
| `/configuracoes/solicitacoes` | "Quero saber se me responderam." | `RequestTimeline` | 2 |
| `/configuracoes/conta-de-anuncios` | "Quero ver ou refazer a conexão." | `AdAccountConnect`, `SpendCapControl` | 6 |
| `/configuracoes/cobrancas` | "Quero conferir o que já paguei." | `FeeBreakdown` (histórico) | 7 |
| `/aprender` | "Quero aprender enquanto não decido." | `CourseNav`, `ProgressTrack` | 10 |
| `/aprender/{modulo}/{aula}` | "Quero assistir e marcar como visto." | `LessonView`, `ProgressTrack` | 10 |

---

> **Revisão de 22/09/2026 — tudo que se administra mora em Configurações.**
>
> `/configuracoes` é tela nova, com navegação de rota de segundo nível e cinco
> seções: **perfil e conta · meu negócio · solicitações · conta de anúncios ·
> cobranças**. O card de usuário do rodapé aponta para ela.
>
> `/negocio` **deixou de existir como rota de primeiro nível** e virou
> `/configuracoes/negocio`, saindo do menu lateral. O conteúdo mudou junto: era
> um hub administrativo (criativos, conexão, cobranças) e passou a ser o
> universo do negócio — produtos, serviços, site, logo e tom de voz, o que os
> agentes leem antes de escrever qualquer anúncio. Conexão e cobranças viraram
> seções irmãs dentro de Configurações; criativos seguiram junto, em
> `/configuracoes/negocio/criativos`.
>
> A alternativa considerada era manter Meu negócio no menu por frequência de
> uso — cardápio e preço mudam quando o negócio muda, não quando alguém vai
> ajustar configuração. Decisão do produto foi reunir. **O custo a vigiar é
> cadastro desatualizado**: se ele aparecer, é esta decisão que se revisita
> primeiro.
>
> **Solicitação deixou de ter rota, das duas.** `/solicitacoes` e
> `/solicitacoes/nova` foram apagadas: o histórico é
> `/configuracoes/solicitacoes`, e abrir um pedido é sempre o modal do botão
> de ajuda, fixo no canto inferior direito de toda tela do app. A rota de
> formulário fazia exatamente o que o modal faz, e manter as duas significava
> manter duas taxonomias, dois textos de apoio e duas promessas de prazo em
> sincronia à mão.
>
> O modal ganhou o que a rota não tinha: **quem o abre diz de onde**. Clicar
> em "avise a equipe" dentro de um erro de cobrança abre o pedido já
> etiquetado com aquele contexto e com a classificação pré-selecionada — a
> pessoa não digita isso. Era a informação mais útil para quem atende, e na
> rota única dependia de a pessoa lembrar de escrever.
>
> Em Início, "Nova solicitação" virou "Criar novo" e abre a criação de projeto
> em camada. Em `/projetos`, os botões "Novo projeto" e "Criar o primeiro
> projeto" apontavam para o formulário de solicitação — sobra da estrutura
> antiga — e passaram a abrir o modal de projeto.
>
> O menu lateral fica com **três itens**: Início, Projetos, Aprender — mais a
> categoria Marketize Tools.

---

## 4. Inventário de telas — gestor

`gestor.semarketize.com` · rotas em `apps/gestor/app/`

### Nível global

| Rota | Job to be done | Componentes | Fase |
|---|---|---|---|
| `/entrar` | "Quero entrar no painel de operação." | `AuthForm` (fluxo separado, RF-02) | 0 |
| `/` **Fila** | "Quero esvaziar a fila sem estourar as 4h." | `DecisionCard`, barra de filtros | 3 |
| `/fila/{id}` | "Quero decidir esta com contexto suficiente." | `DecisionCard`, `AgentOutput`, `RequestTimeline` | 3 |
| `/contas` | "Quero achar a conta certa rápido." | Tabela, `AccountSwitcher` | 3 |
| `/atividade` | "Quero ver o que os agentes andaram fazendo em tudo." | `AgentActivityLog` | 3 |
| `/usuarios` | "Quero bloquear alguém agora." | `UserTable` | 3 |
| `/autonomia` | "Quero definir o que os agentes fazem sozinhos por padrão." | `AutonomyControl` | 3 |
| `/auditoria` | "Quero provar quem acessou o quê." | `AuditEntry`, filtros | 0, 3 |

### Nível de conta

Sempre com a barra de contexto visível (ADR-0007 §5).

| Rota | Job to be done | Componentes | Fase |
|---|---|---|---|
| `/contas/{id}` | "Quero entender o estado desta conta em 5 segundos." | `MetricTile`, `CampaignStateBadge`, estado de ativação | 3 |
| `/contas/{id}/campanhas` | "Quero ver e intervir nas campanhas dela." | Tabela, `CampaignStateBadge`, `SpendCapControl` | 3, 8 |
| `/contas/{id}/solicitacoes` | "Quero o histórico dela." | `RequestTimeline` | 3 |
| `/contas/{id}/contexto` | "Quero ver o que os agentes leram." | `ContextEditor` (edição auditada) | 3 |
| `/contas/{id}/autonomia` | "Quero ligar ou desligar autonomia só nesta." | `AutonomyControl`, envelope do ADR-0006 | 3, 8 |
| `/contas/{id}/atividade` | "Quero rastrear uma ação específica de agente." | `AgentActivityLog` | 3 |
| `/contas/{id}/auditoria` | "Quero ver quem da equipe mexeu aqui." | `AuditEntry` | 3 |

### Elemento de moldura, fora de qualquer rota

O **`KillSwitch`** com o estado atual sempre legível, fixo no rodapé da sidebar. `design-system.md:274` determina que ele nunca fique escondido atrás de menu — então ele não é item de navegação, é parte do shell.

---

## 5. Navegação

### 5.1 Navegação do cliente — não há menu

> ### Substituída em 04/10/2026 pelo [ADR-0016](adr/0016-o-portal-do-cliente-numa-pagina.md)
>
> **O portal do cliente não tem barra lateral.** A `/` é um painel único e os
> acessos rápidos levam às rotas, que continuam existindo.
>
> O motivo está no ADR-0013: o produto é o agente, e o portal é apoio alcançado
> por link. Tudo que esta seção argumentou — três itens e não cinco, 13px contra
> os 15px do corpo, os 248px com 17px de folga medidos em navegador, o popover
> em vez de página para o sino — **supõe uso diário**, alguém que decorou onde
> as coisas ficam. Esse não é o uso previsto.
>
> O texto original fica abaixo, marcado como histórico. Ele não é apagado porque
> a tentação de recolocar uma barra lateral volta toda vez que alguém sentir
> falta de navegação, e o que importa então é saber que ela foi removida **por
> decisão**, não por esquecimento.

**A especificação que vale:**

A `/` tem quatro faixas, nesta ordem:

| Faixa | O que tem | Por quê |
|---|---|---|
| **Saudação** | "Olá, {nome}" e, abaixo, negócio · cidade | Quem chegou por link precisa saber em qual negócio está |
| **Métricas** | Seletor de período (`hoje · 7 dias · 30 dias · mês`, mais faixa à mão) e os cartões | É a pergunta que traz a pessoa ao portal: "está funcionando?" |
| **Acessos rápidos** | Cartões para as rotas que existem | Substitui o menu, e aparece uma vez em vez de em toda tela |
| **O que tem de novo** | As notificações, com o modal de leitura | Quem chega por link quer saber o que mudou |

O seletor reaproveita `PeriodoDeRelatorio`, `ROTULO_DO_PERIODO` e o controle de
faixa de datas que já está em `ListaDeCampanhas`. Ele muda a tela na hora, então
é componente de cliente: a página busca em `app/_dados/` e passa por prop.

**Antes da ativação nada disso aparece.** A `/` continua sendo a jornada de cinco
passos com o slot de próximo passo (ADR-0007 §1) — métrica zerada não é
informação, e três cartões marcando `R$ 0,00` para quem não respondeu o briefing
seriam estado vazio sem ação, proibido pelo `design-system.md:195`.

**Nas telas internas não há moldura nenhuma** — nem barra lateral, nem barra de
topo. O que ancora é a volta nomeada no alto do conteúdo ("← Início", "← Meu
negócio", "← Gerenciador de anúncios").

As telas de **segundo** nível já têm essa migalha. As de **primeiro** não — elas
eram alcançadas pelo menu, e o menu era a volta. Então as seis ganham "← Início"
como parte desta mudança: `/anuncios`, `/aprender`, `/configuracoes`,
`/plano/midia`, `/plano/estrategico` e `/ativar`. A `/` não ganha, porque é o
início.

**O nome do negócio migra para o ponto da decisão.** Sem moldura ele não está
mais visível em toda tela, e o invariante do CLAUDE.md exige nomear o negócio em
toda ação com dinheiro. A troca é favorável: nome em moldura fixa é o que o olho
aprende a ignorar; nome dentro do botão de confirmação, não.

| Tela | Onde o negócio é nomeado |
|---|---|
| `/plano/midia` | Na `BarraDeAprovacao`, junto do valor e da taxa |
| `/ativar/pagamento` | Na confirmação, antes de gerar a cobrança |
| `/anuncios` | No passo final de criar campanha, junto da verba |

**Não há sino fora da `/`.** Novidade só se vê no painel. Para um portal de apoio
é coerente; se o uso virar diário, é esta linha que se revisita.

**As "Marketize Tools" não precisaram de realocação:** esta seção descrevia cinco
ferramentas e uma rota `/ferramentas/{slug}` que **nunca foram construídas** — o
menu montava três itens e aquela rota não existe. O documento estava à frente do
código.

**O gestor não muda.** A §5.2 continua valendo: lá o uso é diário, o operador
salta entre contas o dia inteiro, e a `Moldura` em `packages/ui` mantém a
variante `'gestor'`.

---

<details>
<summary><strong>Histórico — o menu lateral do cliente, substituído em 04/10/2026</strong></summary>

**Menu do cliente — 3 itens principais, mais categorias** *(texto de 22/09/2026, não vale mais)*

> **Revisão de 15, 17 e 22/09/2026.** Eram cinco itens num grupo só; a mudança
> veio de uma direção de produto dada diretamente, ainda **não** propagada para
> `PRD.md`, `SPEC.md` nem `ROADMAP.md` — quem for planejar a partir deles
> precisa saber que este parágrafo é o mais atual. O que mudou de conteúdo (não
> só de rótulo) está descrito logo abaixo de cada item; o resto desta seção é a
> justificativa antiga, ainda válida no que não foi tocado.
>
> Em 22/09 **Meu negócio saiu do menu** e virou seção de `/configuracoes`. A
> lista caiu para três.

**Principais — sem título de categoria:**

1. **Início**
2. **Projetos**
3. **Aprender**

Não levam rótulo de categoria de propósito: são o que a pessoa usa todo dia, e
três itens se leem de uma vez. Um título em cima deles só empurraria o
primeiro item para baixo e obrigaria o olho a ler um cabeçalho antes de chegar
ao que importa. Categoria serve para quando a lista cresce a ponto de precisar
de mapa.

Tudo que a pessoa **administra** — perfil, negócio, pedidos, conexões e
cobranças — fica fora do menu, sob `/configuracoes`, alcançado pelo card de
usuário do rodapé. O menu passa a listar só o que se **usa**.

**Categoria "Marketize Tools":**

5. **Gerador de imagens** — *em breve*
6. **Gerador de vídeos** — *em breve*
7. **Análise de concorrentes** — *em breve*
8. **Gerenciagram** — *em breve*
9. **Gerenciador de anúncios** — *em breve*

As cinco ainda não existem, e aparecem mesmo assim: o menu também é onde se
anuncia o que vem. **São links comuns, sem marca de "em breve" no item.** Cada
uma leva a `/ferramentas/{slug}`, uma tela que explica o que a ferramenta vai
fazer e oferece o caminho que **já** funciona hoje — pedir para a equipe, que
abre o modal de ajuda **já etiquetado com o nome da ferramenta**, para quem
atende saber de onde o pedido veio sem depender de a pessoa escrever.

Isso é o que separa anunciar de prometer no vazio. O §4 diz que "vazio é
convite" e que estado vazio sem saída é decoração: uma página que só escreve
"em breve" é exatamente essa decoração, porque a pessoa clicou querendo fazer
algo e sai sem ter feito nada. Numa agência operada por agentes, a resposta
honesta para "ainda não dá para gerar a imagem sozinho" é "peça e a gente faz"
— que é o produto funcionando, não um consolo.

Nenhuma data é prometida em nenhuma das telas. Prazo inventado só cria uma
segunda decepção quando passa.

A lista das ferramentas mora em um módulo só
(`app/(app)/ferramentas/ferramentas.ts`), de onde o menu monta os itens e a
rota resolve o slug. Enquanto eram duas listas, bastava renomear uma ferramenta
de um lado para o menu apontar para uma página inexistente. Slug desconhecido
cai no 404 da superfície. Quando uma ferramenta nascer de verdade, ela ganha
rota própria e sai desta lista — é assim que a rota dinâmica encolhe sozinha
até desaparecer.

**Rodapé — Notificações e o card de conta.** Os dois respondem à mesma
pergunta ("o que é meu?") e por isso ficam juntos, embaixo, longe do que a
pessoa veio fazer. Notificação na lista de cima competiria com Início e
Projetos por atenção todo dia, sendo que só importa quando há algo novo.

**Revisão de 17/09/2026: abre um painel, não uma página.** Notificação é algo
que se **consulta de passagem** — a pessoa quer ver o que aconteceu e voltar
para o que estava fazendo, não abandonar a tela para chegar numa central. O
sino abre um `Popover` ancorado no próprio rodapé, sem escurecer o resto da
tela (não é `Modal`: quem abre continua podendo interagir com o que está por
trás). Vazio, diz "Nada por aqui ainda"; com itens, cada um mostra título,
corpo, quando, e distingue lido de não lido por **ponto azul mais peso de
fonte mais texto** — nunca só a cor (§4, WCAG 1.4.1). Um botão à parte marca
como lida sem abrir nada. Sem backend, "lida" é estado de sessão, como o resto
do produto sobre fixtures.

**Clicar numa notificação abre um modal de leitura, não navega.** O painel
mostra de cada notificação só uma linha, e nem toda notificação é aviso curto:
quando a equipe escreve pelo painel gestor, é mensagem de gente para gente, e
mandar a pessoa direto para uma campanha pularia justamente o texto que
motivou avisar. A leitura tem três formas, conforme quem escreveu — e isso não
é escolha estética, é o §4:

| Origem | Como se lê | O que se pode fazer |
|---|---|---|
| `equipe` | `BlocoDaEquipe`, neutro | Responder, ali mesmo |
| `agente` | `BlocoDoAgente`, com os três sinais de atribuição | Ir ao objeto |
| `sistema` | Texto simples, sem fingir ser nenhum dos dois | Ir ao objeto |

Responder só aparece onde há alguém para responder: um campo embaixo de um
aviso automático prometeria uma conversa que não acontece. O envio falha com
mensagem honesta, como o formulário de solicitação — marcar como lida é estado
desta tela e pode ser local; entregar um texto a outra pessoa, não.

Abrir para ler **é** ter lido: exigir os dois cliques deixaria o contador
mentindo sobre o que a pessoa já viu.

A rota `/notificacoes` (que existiu brevemente como tela de "em breve") foi
removida — o painel substitui a ideia de central.

**Densidade do menu, menor que a do conteúdo.** O item usa 13px e ícone de
18px, contra os 15px do corpo. O §1.4 fixa o corpo em 15 porque "o público é
dono de restaurante, não desenvolvedor", e isso vale para o texto que se
**lê**; item de menu não se lê, se reconhece — a pessoa mira um alvo que já
sabe onde fica. Com nove itens em duas categorias mais o rodapé, 15px
empurrava a lista para além da janela numa tela de 900px de altura. A área de
acerto não encolheu junto: `alvo-de-toque` mantém os 44px do §4 onde o
ponteiro é grosso, então o item ficou menor para o olho e do mesmo tamanho
para o dedo.

A sidebar continua em **248px**. Chegou a ir para 264 quando os rótulos longos
não cabiam a 15px; baixar a densidade resolveu o mesmo problema pela outra
ponta (o pior rótulo passou a pedir 231px) e a largura voltou, com 17px de
folga medidos em navegador. Fica registrado porque a tentação de alargar volta
toda vez que um rótulo não cabe — e alargar a moldura é sempre tirar espaço do
conteúdo.

**Solicitações saiu do menu.** A rota continua existindo, mas deixa de ser
item de primeiro nível — o histórico de pedidos vai morar nas configurações
do negócio (ainda não construídas). O motivo é a mudança de fluxo que essa
revisão antecipa: "nova solicitação" a partir de Início deixa de abrir um
formulário e passa a **criar um projeto** — discussão de fluxo ainda em
aberto, registrada aqui para não se perder, não decidida.

**Campanhas virou Projetos.** Não é só rótulo: passa a ser uma biblioteca —
tudo que o negócio já criou, não só o que está no ar. A rota de código
foi para `/anuncios` em 17/09/2026, quando a reestruturação saiu do papel.

**O que separa projeto de campanha.** Um projeto reúne um trabalho inteiro —
os criativos que saíram dele, o anúncio que subiu e os posts publicados — e
`/projetos/{id}` é onde as três coisas aparecem lado a lado. A campanha é só
uma das saídas possíveis, e por isso mora no Gerenciador de anúncios, que é
onde se opera mídia paga.

A separação se paga num caso concreto que a fixture cobre de propósito: existe
projeto **sem anúncio nenhum**, só com criativo e post orgânico. Numa lista de
campanhas, um trabalho desses simplesmente não apareceria. O detalhe do projeto
também não repete os controles de verba e pausa — linka para o gerenciador,
porque duplicar o botão de pausar em duas telas é como duas telas passam a
discordar sobre o mesmo estado.

**Projeto abre rota; imagem abre camada.** O critério não é novo — é o mesmo
do ADR-0007, que recusou modal para o plano porque modal "não segura documento
longo com rolagem, não é linkável de e-mail nem de WhatsApp, e não sobrevive a
um refresh". Aplicado aqui:

| | Projeto | Imagem |
|---|---|---|
| O que é | Estratégia, anúncios, peças — interligado | Uma peça, sozinha |
| Alguém manda o endereço por WhatsApp? | Sim | Não |
| Onde a pessoa quer voltar depois | Ao trabalho | À mesma posição da grade |
| **Padrão** | **Rota** (`/projetos/{id}`) | **Camada** (visor sobre a galeria) |

O visor é o mesmo nas três galerias — biblioteca, detalhe do projeto e acervo
em `/configuracoes/negocio/criativos`. A peça é a mesma; clicar nela abrir coisas diferentes
conforme a tela seria a inconsistência que o padrão existe para evitar. O que
muda é só o que a peça tem a oferecer: com projeto de origem, ganha "Ver o
projeto"; sem, não ganha um botão que não leva a lugar nenhum.

Na grade a peça é quadrada, no visor ela tem a proporção real. Não é
contradição: na grade o assunto é a coleção, e alinhar os rótulos vale mais;
no visor o assunto é a peça, e recortá-la comeria justamente o que a pessoa
abriu para ver.

**O Gerenciador de anúncios deixou de ser "em breve" no mesmo movimento.** Ele
recebeu o conteúdo que vivia em `/campanhas`, ganhou rota própria e saiu da
lista de ferramentas por nascer — que era exatamente o comportamento previsto
quando aquela lista foi criada.

**Meu negócio mudou de sentido, de conteúdo e de lugar — e a mudança está
implementada.** Virou o "universo do negócio": produtos, serviços, site, logo
e tom de voz, o que o cliente cadastra sobre o próprio negócio para os agentes
terem com que trabalhar. Conexão de conta e cobranças saíram dali.

Em 22/09/2026 a tela **saiu do menu** e passou a ser `/configuracoes/negocio`,
uma seção de Configurações ao lado de perfil, solicitações, conta de anúncios
e cobranças. O raciocínio contrário — que ela merecia o menu por frequência de
uso, já que cardápio e preço mudam com o negócio — ficou registrado na nota de
revisão do §3, com o sinal que mandaria revisitar a decisão: cadastro
desatualizado.

Justificativa por posição serial (`design-system.md:182` — *"o que mais importa abre e fecha a lista"*), que continua valendo:

- **Início** abre porque é onde mora a ação pendente. Antes da ativação é a única tela que importa; depois, é onde a métrica aparece.
- **Aprender** fecha porque é o item de retenção — precisa ser encontrável pela conta que cadastrou e não rodou campanha (o `ROADMAP.md` prevê exatamente esse uso para a área de membros), mas nunca pode competir com o caminho do dinheiro.
- **Projetos** fica no meio: é o resultado do trabalho, e é o que a atenção do dono de negócio procura depois de saber que não há nada pendente.

Três itens dispensam cabeçalho de grupo, como quatro e cinco dispensavam (Hick e Miller, `design-system.md:140-141`). Conta, perfil, negócio e sair moram atrás do card de usuário do rodapé, em `/configuracoes`.

**Não-itens, com o motivo registrado:**

- **"Planos" não é item.** O plano é alcançado por Início enquanto pendente, e por Projetos depois. Item permanente ficaria morto após a ativação — e item de menu morto ensina a pessoa a ignorar o menu.
- **"Ajuda" não é item.** Ajuda é contextual, na linha que falhou, mais o WhatsApp.
- **`AccountSwitcher` não existe no cliente.** O MVP é 1 usuário : 1 conta. Registrado aqui para ninguém adicionar por simetria com o gestor.
- **Nenhum item leva contador agora.** Solicitações era o único que levava, e saiu do menu. Se Projetos precisar de um sinal de "coisa esperando", decide-se quando o histórico for redesenhado.

</details>

### 5.2 Menu do gestor — 6 itens em 2 grupos

**Operação**
1. **Fila**
2. **Contas**
3. **Atividade dos agentes**

**Administração**
4. **Usuários**
5. **Autonomia**
6. **Auditoria**

Justificativa:

- **Fila** abre porque é o único item com promessa de tempo atrelada. Primazia para o que tem prazo.
- **Auditoria** fecha porque é o item que se procura deliberadamente, quase sempre sob pressão. Recência é a segunda melhor posição de recall, e sob estresse a última posição é a mais rápida de varrer.
- **Autonomia** fica enterrada no meio de propósito: é a configuração mais perigosa e a menos frequente. Posição de menor recall significa menos toque acidental.
- Dois grupos, e não seis itens soltos, porque a fronteira Operação/Administração é real: o operador vive no primeiro, o administrador entra no segundo (proximidade e região comum, `design-system.md:178-179`).

> **03/11/2026 — Suporte entra em Operação**, logo depois da Supervisão (o antigo item Fila). É a lista de **todo número que falou com o agente** — cliente, quem nunca se cadastrou e número bloqueado —, com a conversa ao lado, no jeito do WhatsApp Web (`/suporte` e `/suporte/{contatoId}`). Vem em segundo porque é para onde a Supervisão manda: quase toda exceção é uma conversa a abrir. **Sem contador**: quem pediu gente já está contado na Supervisão, e dois números para a mesma espera ensinariam a ignorar os dois. A conversa dentro da conta (§5.3) continua existindo; o Suporte é o que alcança quem não tem conta.

### 5.3 Navegação dentro do contexto de conta

Ao entrar em `/contas/{id}`, a navegação global é **substituída** por um segundo nível — *Visão geral · Campanhas · Solicitações · Contexto · Autonomia · Auditoria*.

**Substituída, não somada.** Duas listas simultâneas é exatamente onde o operador clica no item global achando que é da conta.

O padrão visual é migalha mais abas — convenção conhecida, nunca invenção (Jakob, `design-system.md:172-173`).

---

## 6. Sequências de fluxo

Cada sequência segue o mesmo formato: **gatilho → passos → ramificações → pontos de saída → o que fica salvo se abandonar.** O último campo é o que a maioria dos documentos de fluxo esquece, e é o que decide se o funil vaza.

| # | Sequência | O que resolve | Métrica que serve |
|---|---|---|---|
| **F1** | Cadastro → verificação → onboarding em 3 passos → geração do plano | O maior volume de abandono bruto. Define autosave, retomada, e o que acontece se a pessoa fecha no passo 2 | Cadastro → onboarding > 60% |
| **F2** | Plano estratégico streamando → aprovação → plano de mídia → fee revelado | O ponto de maior valor percebido. Define o tratamento dos ~40s de geração e onde a aprovação vive | Onboarding → plano aprovado > 50% |
| **F3** | Ativação: conta conectada + criativo + taxa paga → webhook → campanha no ar | **O gargalo.** Inclui os 4 estados de onboarding do ADR-0003 §8. A bifurcação do Q6 caiu com o ADR-0009 — os três requisitos são paralelos | Plano aprovado → campanha ativa > 40% |
| **F4** | Solicitação: envio → `autonomy_policy` → `auto` ou fila → devolutiva → notificação | Define como o cliente percebe a diferença entre "resolvido pela máquina" e "resolvido por gente" — e se confia nas duas | Sem toque humano > 30% |
| **F5** | Fila do gestor: abrir → priorizar → decidir → devolutiva obrigatória → notificar | Define a ordenação padrão e o que precisa estar no `DecisionCard` para decidir sem abrir outra aba | Mediana < 4h úteis |
| **F6** | Operador entra na conta de um cliente → age → sai | Barra de contexto, registro em `audit_log`, saída explícita. Fluxo de maior risco operacional | — (risco) |
| **F7** | Campanha auto-criada → notificação → pausar direto da notificação | Exigido pelo ADR-0006 §8 (RF-43) e sem tela desenhada até aqui. Vale para cliente **e** operador | — (ADR-0006 Risco 1) |
| **F8** | Ação destrutiva: bloquear usuário, kill switch, pausar tudo | Confirmação nomeando o objeto (`design-system.md:194`); perigo nunca adjacente à primária (`design-system.md:170`) | — (risco) |
| **F9** | Conta abandonada volta pela régua D+3 / D+7 / D+14 | Onde a mensagem aterrissa. Não pode ser `/` genérico — abre no passo exato que faltava | Recuperação do funil |

---

## 7. O gargalo dos 40%

`PRD.md` §10 projeta a maior queda do funil em **plano aprovado → campanha ativa (> 40%)**, e diz que ela "mede a fricção do fee e da conexão de conta". São três gates bloqueantes em sequência, logo depois do momento de maior entusiasmo.

Cinco ataques, todos de fluxo:

**1. Revelar o fee no plano de mídia, não depois.** O `FeeBreakdown` entra em `/plano/midia`, ao lado do orçamento, **antes** da aprovação. Descobrir o custo depois de já ter entregado acesso à conta de anúncios é vivido como armadilha, e queima a confiança recém-construída. Tesler (`design-system.md:137`): o cliente lê `R$ 400 · 20% sobre R$ 2.000`, nunca a tabela de faixas.

**2. Pré-enquadrar a conexão antes do modal da Meta.** Uma tela nossa, três frases, antes de o `AdAccountConnect` abrir: o que a Marketize vai poder fazer, o que não vai, e que **a conta continua no nome do cliente** (ADR-0003 §8). O modal é da Meta — lá dentro não dá para explicar nada. É a cópia de maior alavancagem do produto inteiro.

**3. Os quatro estados do ADR-0003 §8 viram quatro desfechos nomeados**, cada um com sua recuperação. Nada de erro genérico. O caso "Instagram pessoal, nunca converteu" **tira a pessoa da plataforma** — precisa de tela própria com o passo a passo da conversão, botão "já converti, tentar de novo", e caminho de socorro. É o ponto único mais provável de perda.

**4. Escape humano na terceira falha.** Depois de duas tentativas falhas de conexão, a linha oferece **"Falar com alguém"**, que cria um `request` do tipo `conexao_conta` com o erro já anexado. Converte abandono silencioso em item de fila com prazo.

**5. Paralelizar o que dá.** Criativo e conexão não dependem um do outro. Travar num não pode travar no outro (ADR-0007 §4).

**Instrumentação exigida:** a tela `/ativar` emite evento por **linha** e por **desfecho**, não só "ativou / não ativou". Sem isso, os 40% viram um número sem diagnóstico e não dá para saber se o vilão é o fee, a Meta ou o criativo.

> ### Bloqueio declarado — Q6 · **resolvido em 24/09/2026**
> O risco era a base fechar em **"valor aportado"**: aí o cliente precisaria abastecer a conta de anúncios antes de a taxa ser calculável — numa plataforma que não é nossa —, os três requisitos deixariam de ser paralelos e `/ativar` ganharia um quarto item fora do nosso controle.
>
> **Não aconteceu.** O ADR-0009 fixou a base na **verba declarada**, e declarar não depende de conexão nenhuma: a pessoa diz quanto quer investir, paga a taxa e a conexão segue o próprio caminho. Os três requisitos continuam paralelos e a segunda ramificação não precisa ser desenhada.
>
> O que muda em `/ativar` é menor e é ganho: a linha da taxa passa a poder ser concluída antes da conexão, então ela deixa de ser candidata a vilão dos 40%.

---

## 8. Esqueleto de layout por arquétipo

Seis arquétipos cobrem as telas. Cada tela do inventário declara a qual pertence.

> **Acrescentado em 04/10/2026 ([ADR-0016](adr/0016-o-portal-do-cliente-numa-pagina.md)):** o **painel único**. Ele é o único arquétipo sem ação primária, e isso é deliberado — a regra "uma ação primária por tela" existe para não competir por atenção quando há algo a fazer, e um painel de orientação não tem o que cobrar. Quem tem pendência não cai nele: cai no painel de estado.

| Arquétipo | Topo | Ação primária | Segunda dobra | Escondido |
|---|---|---|---|---|
| **Painel único** (`/` do cliente, modo ativado) | Saudação com negócio e cidade | Nenhuma — o painel orienta, não cobra | Métricas com filtro, acessos rápidos, novidades | Nada: é a única tela sem moldura a esconder |
| **Painel de estado** (`/` do cliente antes de ativar, `/contas/{id}` no gestor) | Slot de próximo passo ou resumo do estado | A única pendência do momento | Métricas, checklist da jornada | Histórico, configuração |
| **Documento com decisão** (`/plano/*`) | Título e atribuição de quem gerou | Barra fixa no rodapé da coluna de leitura | — (documento contínuo) | Versões anteriores |
| **Lista ou fila** (`/`gestor, `/anuncios`, `/solicitacoes`) | Três números de cabeçalho e barra de filtros | A do primeiro item, não da página | Paginação | Filtros avançados |
| **Formulário em passos** (`/comecar`) | Medidor de progresso | Avançar | — (um passo por vez) | Passos futuros |
| **Detalhe com métrica** (`/anuncios/{id}`) | Identificação e estado | A ação mais provável naquele estado | Métricas, log do agente | Ações destrutivas, atrás de confirmação |

Regras que valem para os seis:

- **Uma ação primária por tela** (`design-system.md:120`). Onde há três requisitos, só o bloqueante do momento é primário.
- **Ação destrutiva nunca adjacente à primária** (`design-system.md:170`), sempre separada por espaçador.
- **Os três estados são obrigatórios** — carregando, vazio e erro. Tela sem os três não está pronta (`design-system.md:326`).
- **Estado vazio traz ação** (`design-system.md:195`). Ilustração sem saída é decoração.

---

## 9. Navegação entre superfícies

Read-through, nunca impersonação (ADR-0007 §5). As quatro regras:

1. **Barra de contexto permanente** com o nome por extenso: "Você está vendo dados de {nome}". Texto, não só cor.
2. **Trocar de conta volta sempre para `/contas/{id}`**, nunca para a página equivalente da conta anterior.
3. **Sair é explícito e nomeado**: "Sair da conta de {nome}". Não existe saída implícita clicando no logo.
4. **O `audit_log` da sessão é visível ao próprio operador** dentro do contexto.

---

## 10. Estados de página

> **Revisão de 22/09/2026 — os oito existem.** Eram estados de componente
> apenas; agora cada um tem onde morar. A coluna "Onde" é o que foi
> construído.

| Estado | Quando | Comportamento | Onde |
|---|---|---|---|
| **404** | Rota inexistente | Volta para a home da superfície, nomeando o que não foi encontrado | `app/not-found.tsx` |
| **403 / conta bloqueada** | Usuário bloqueado (RF-04) | Mensagem sem jargão, com canal de contato. Campanhas já foram pausadas pelo sistema | `/bloqueado` |
| **Sessão expirada** | Token vencido | Preserva a rota pretendida e retorna a ela depois do login | `/sessao-expirada?de=` |
| **E-mail não verificado** | Antes de `verificada` | Bloqueia o app, oferece reenvio com limite de frequência | `/verificar-email` + `Reenvio` |
| **Offline** | Sem rede | Avisa e preserva rascunho local do que estava sendo escrito | `AvisoDeOffline`, faixa no layout do app |
| **Falha de streaming** | Stream do plano morre no meio | **Retoma de onde parou**, nunca reinicia. Reiniciar 40s de geração é o pior desfecho possível no momento de maior expectativa | `GeracaoDoPlano`, estado `falhou` |
| **Agente indisponível** | Erro ou recusa do modelo | Diz que o plano vai demorar mais, cria acompanhamento, não deixa a pessoa esperando em tela | `GeracaoDoPlano`, estado `indisponivel` |
| **Manutenção** | Deploy ou incidente | Página estática, sem depender do app | `/manutencao` — **falta a regra no edge**, ver nota |

**Sobre manutenção.** A rota existe e é pré-renderizada em HTML no build, sem
ler sessão nem fixtures. Mas uma página de manutenção servida pela aplicação
que caiu não aparece: numa queda real, quem serve tem de ser o edge, apontando
para o HTML gerado no build. **A rota existir dá a falsa impressão de que o
problema está resolvido** — sem a regra no edge, ela só cobre manutenção
planejada.

**Além dos oito.** O framework também ganhou o que não tinha: `loading.tsx` e
`error.tsx` em dezesseis rotas, e um `global-error.tsx` para o erro que derruba
o próprio layout raiz. Antes disso, uma exceção em runtime caía na tela genérica
do Next — em inglês, sem moldura e sem caminho de volta.

---

## 11. Deep links e entradas laterais

Toda entrada que não vem do menu. Para cada uma: onde aterrissa, e o que acontece se o estado já mudou.

| Entrada | Aterrissa em | Se o estado já mudou |
|---|---|---|
| E-mail de verificação | `/verificar-email` → segue para `/comecar` | Já verificado: vai direto para a próxima pendência |
| Notificação de campanha auto-criada (RF-43) | `/anuncios/{id}` com a ação de pausar em destaque | **Campanha já encerrada** (prazo de 14 dias do ADR-0006): mostra o resultado, sem oferecer pausar |
| Régua de reativação D+3 / D+7 / D+14 | O passo exato que faltava, nunca `/` | Já ativou: cai no dashboard, e a régua é cancelada |
| Link de devolutiva de solicitação | `/configuracoes/solicitacoes/{id}` | Pedido de outra conta é tratado como inexistente — dizer "existe, mas não é seu" confirmaria a existência do pedido alheio |
| Relatório de performance por WhatsApp | `/anuncios/{id}` | Campanha pausada: mostra o estado atual antes da métrica |

**Regra geral:** link obsoleto nunca dá erro. Ele mostra o estado atual e oferece a ação que faz sentido agora.

---

## 12. Responsivo

O breakpoint e o piso de suporte estão no `design-system.md` §1.6. O que este documento define é o **comportamento** abaixo dele — e as duas superfícies colapsam de formas diferentes, de propósito.

> **Emenda de 04/10/2026 ([ADR-0016](adr/0016-o-portal-do-cliente-numa-pagina.md)) — o cliente não colapsa nada.** Sem barra lateral não há fileira nem gaveta: a `/` é uma coluna de faixas que empilha sozinha, e as telas internas não têm moldura. Tudo que esta seção diz sobre o cliente — a fileira de 5 itens, a revisão de 17/09 sobre número de grupos, o rodapé entrando na gaveta — **vale só para o gestor** a partir daqui. Os cartões de acesso rápido usam a grade por `minmax` do ADR-0008, que reflui sem segundo breakpoint.

**Cliente** — a sidebar de 5 itens vira fileira horizontal no topo. Com cinco itens curtos, cabe. *(histórico: não há mais sidebar no cliente)*

**Gestor** — a sidebar de 6 itens em 2 grupos vira gaveta. Fileira horizontal não segura dois grupos sem virar rolagem lateral, que é onde se erra o alvo.

**O `KillSwitch` fica fora da gaveta**, sempre visível. O cenário em que alguém abre o painel gestor no celular é justamente a emergência — enterrar o controle de emergência atrás de um toque a mais é o erro exato a não cometer.

> **Revisão de 17/09/2026.** A regra acima era "cliente é fileira, gestor é
> gaveta". Quem decide, na verdade, é o **número de grupos**: a fileira achata
> os grupos num amontoado e faz os títulos sumirem — que é justamente o mapa
> que motivou dividir a lista. Um grupo só continua em fileira; dois ou mais
> viram gaveta. O argumento que este documento já dava para a gaveta do gestor
> é sobre grupos, não sobre quem está olhando, então quando o cliente ganhou
> "Marketize Tools" ele passou a cair no mesmo caso. O KillSwitch continua
> fora da gaveta, e isso segue valendo só para o gestor.
>
> O rodapé do **cliente**, ao contrário, entra **dentro** da gaveta. A
> assimetria é deliberada: o rodapé do gestor é o KillSwitch, que precisa estar
> sempre à vista; o do cliente é notificação e card de conta, que não têm
> urgência e fora da gaveta virariam ruído permanente na barra do celular. Sem
> entrar nela, não existiriam abaixo do breakpoint.

---

## 13. Rastreabilidade

| Tela | RF | Fase |
|---|---|---|
| `/entrar`, `/criar-conta`, `/verificar-email` | RF-01, RF-02 | 0 |
| `/comecar`, `/configuracoes/negocio` | RF-06, RF-07, RF-08 | 1 |
| `/` (cliente) | RF-09 | 2 |
| `/anuncios`, `/anuncios/{id}` | RF-09, RF-28 | 2, 6 |
| `/projetos`, `/projetos/{id}` | — (conceito novo, sem RF) | 2 |
| `/configuracoes/solicitacoes` + modal de ajuda (sem rota) | RF-10, RF-11 | 2 |
| `/configuracoes/negocio/criativos` | RF-12 | 2 |
| `/plano/estrategico`, `/plano/midia` | RF-13, RF-20, RF-21, RF-22, RF-23 | 4, 5 |
| `/ativar`, `/ativar/conectar` | RF-31 | 6 |
| `/ativar/pagamento`, `/configuracoes/cobrancas` | RF-26, RF-28, RF-30 | 7 |
| `/configuracoes/conta-de-anuncios` | RF-31, RF-34 | 6, 8 |
| `/` (gestor), `/fila/{id}` | RF-14, RF-15 | 3 |
| `/contas`, `/contas/{id}/*` | RF-05, RF-16 | 3 |
| `/autonomia`, `/contas/{id}/autonomia` | RF-17, RF-24, RF-42 | 3, 8 |
| `/atividade`, `/contas/{id}/atividade` | RF-18, RF-43 | 3 |
| `/usuarios` | RF-04, RF-19 | 3 |
| `/auditoria` | RF-05 | 0, 3 |
| `/aprender/*` | RF-40, RF-41 | 10 |
| `KillSwitch` (moldura) | RF-35 | 8 |

**Sem tela, por serem backend puro:** RF-03, RF-25, RF-27, RF-29, RF-32, RF-33.
**Sem tela, por serem canal WhatsApp:** RF-36 a RF-39 (Fase 9).

---

## 14. Regras de manutenção deste documento

1. **Tela que exige componente fora do inventário do `design-system.md` §7 é sinal de replanejar a tela, não de criar componente.** Sem essa regra, 22 componentes viram 40 em três semanas.
2. **Nenhum valor visual entra aqui.** Hex, px e token moram no design system.
3. **Toda tela nova declara job-to-be-done, ação primária única e os três estados** antes de entrar no inventário.
4. **As três jornadas do `PRD.md` §7 são a fonte dos testes E2E** de `SPEC.md` §7 (Playwright cobre ativação, solicitação e supervisão). Mudou a sequência aqui, muda o teste lá.
