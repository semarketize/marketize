# Design System — Marketize

*Versão 1.0 · 07/09/2026 · Deriva de `PRD.md`, `SPEC.md` e ADR-0005*

Este documento é o contrato visual e de interação do produto. Ele alimenta a task **T0.15** da Fase 0 e vale para as duas superfícies (`app.semarketize.com` e `gestor.semarketize.com`).

Regra geral: **cada escolha aqui carrega informação.** Nada é decoração. Quando um valor não tem justificativa funcional, ele não entra.

**Escopo da v1: tema claro apenas** (ADR-0005). Não há tema escuro no MVP — a moldura escura do painel gestor é marcação de contexto, não um tema.

---

## 1. Fundamentos

### 1.1 Cor — neutros

| Token | Hex | Uso | Contraste s/ branco |
|---|---|---|---|
| `ink` | `#0A0A0A` | Texto principal, botão escuro | 19,80:1 |
| `paper` | `#FFFFFF` | Superfície de conteúdo | — |
| `mist` | `#F6F7F9` | Fundo do app, superfície recuada | 1,07:1 |
| `line` | `#E8EAEE` | Divisores decorativos | 1,20:1 |
| `line-strong` | `#7C838E` | Limite de controle: input, select, checkbox | 3,82:1 |
| `muted` | `#6B7280` | Texto secundário | 4,83:1 |

Os neutros têm viés frio deliberado (azul levemente acima do vermelho em cada valor) para conversarem com o azul da marca em vez de brigarem com ele.

**Dois níveis de borda, e o motivo.** A WCAG 1.4.11 exige 3:1 no limite de um componente de interface. Nenhum cinza claro alcança isso: `#E8EAEE` dá 1,20:1 e mesmo `#9BA3B0` fica em 2,54:1. A borda de hairline elegante **reprova em campo de formulário**. Por isso `line` fica restrita a divisores — que são decorativos e isentos — e `line-strong` marca todo limite que a pessoa precisa enxergar para operar.

**O valor de `line-strong` é ditado pela superfície mais escura, não pelo branco.** Era `#8A919C` até 09/09/2026, verificado apenas sobre `paper`, onde dava 3,18:1 — sobra de 0,18 sobre o mínimo. Sobre `mist`, que é o fundo do app, caía para 2,96:1; sobre `signal-50`, 2,88:1; sobre `signal-100`, 2,51:1. Ou seja: o token criado para resolver contraste de borda de campo reprovava em todo lugar exceto branco puro. `#7C838E` passa nas quatro superfícies (pior caso 3,02:1 sobre `signal-100`) e preserva a mesma distância entre canais — B +18 e G +7 sobre R —, então o viés frio não muda.

O erro não foi o valor; foi ter verificado contra um fundo só. Por isso o contraste agora é calculado em teste (`packages/ui/test/contraste.test.ts`), cobrindo cada token contra cada superfície onde ele pode pousar. Os números desta tabela são verificados por esse teste — se divergirem, o CI falha.

### 1.2 Cor — azul da marca

Derivado do wordmark, `#2727FA` = HSL(240°, 95%, 57%).

| Token | Hex | Uso | Texto branco sobre |
|---|---|---|---|
| `signal-50` | `#F3F3FB` | Superfície de conteúdo de IA, fundo selecionado | — |
| `signal-100` | `#E3E3F7` | Hover de item selecionado | — |
| `signal-200` | `#C3C3F3` | Borda em superfície tingida (decorativa) | — |
| `signal-500` | `#4C4CFB` | Primário desabilitado | 5,62:1 |
| `signal-600` | `#2727FA` | **Botão primário, link, foco, item ativo** | 7,62:1 |
| `signal-700` | `#0909DF` | Hover do primário | 9,92:1 |
| `signal-800` | `#0909AF` | Pressionado | 12,58:1 |

**A regra que mantém o azul disciplinado:** azul é o que a pessoa pode acionar. Botão, link, foco, item ativo, seleção, preenchimento de progresso. Superfície grande, texto corrido e estrutura permanecem em branco e cinza. Assim o azul tem presença de marca sem virar papel de parede.

`signal-200` como borda dá 1,69:1 — decorativa apenas. Limite de controle em superfície tingida continua usando `line-strong`.

### 1.3 Cor — estados

Sempre ponto de 6px **mais** texto. Nunca badge colorido grande, nunca cor sozinha.

| Estado | Cor do ponto | Texto |
|---|---|---|
| Pendente | `#B45309` | "Aguardando aprovação" |
| Aprovado | `#15803D` | "Aprovado" |
| Rejeitado | `#B91C1C` | "Rejeitado" |
| Automático | `signal-600` | "Executado automaticamente" |

### 1.4 Tipografia

**Geist**, família única, licença livre. Sem monoespaçada — números tabulares saem do próprio Geist via `font-variant-numeric: tabular-nums`.

| Papel | Tamanho / entrelinha | Peso |
|---|---|---|
| Título de página | 28 / 1.2 | 600 |
| Seção | 20 / 1.3 | 600 |
| Título de card | 16 / 1.4 | 500 |
| Corpo | 15 / 1.55 | 400 |
| Apoio | 13 / 1.5 | 400 |
| Micro | 12 / 1.4 | 500 |

Corpo em 15px, não nos 14px habituais: o público é dono de restaurante, clínica e barbearia, não desenvolvedor.

Medida máxima de 65 caracteres por linha. **Sentence case em toda a interface.** Nenhum rótulo em caixa-alta — é o tell mais comum de interface genérica, e prejudica a leitura.

### 1.5 Raio — hierarquia que codifica interatividade

Raio único em tudo não informa nada. Aqui o raio diz o que a coisa é:

| Raio | O que recebe |
|---|---|
| `999px` | Botões, chips, filtros, tags — **o que se aperta** |
| `16px` | Cards e painéis — **contêineres** |
| `12px` | Inputs, menus, dropdowns — **o que abre ou recebe texto** |
| `8px` | Miniaturas, avatares em conteúdo — **mídia** |
| `0` | Linhas de tabela, divisores — **estrutura** |

Com o tempo, a pessoa aprende a ler a forma antes de ler o rótulo.

### 1.6 Espaço

Base de 8px. Escala: `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64`.

Sidebar de 248px fixa. Conteúdo com padding de 32px. Formulário e texto de leitura limitados a 720px de largura.

**Breakpoint único em 860px.** Abaixo dele a sidebar sai do eixo lateral — o comportamento difere por superfície e está especificado em `fluxo-e-navegacao.md` §12. Piso de suporte: 360px.

### 1.7 Elevação — sombra só onde há altura real

**Cards não têm sombra.** Separação por borda `line`.

Sombra fica reservada ao que de fato flutua sobre a página:

| Camada | Sombra |
|---|---|
| Dropdown, popover | `0 4px 12px rgba(10,10,10,.08)` |
| Modal, sheet | `0 16px 48px rgba(10,10,10,.16)` |
| Toast | `0 8px 24px rgba(10,10,10,.12)` |

Sombra idêntica embaixo de todo card é decoração fingindo de física — e envelhece mal.

### 1.8 Movimento

Transições de 120–200ms, com `ease-out`. Movimento apenas como **resposta a ação da pessoa**: abrir, expandir, confirmar, remover.

Sem fade-up em scroll. Sem animação de entrada por seção. `prefers-reduced-motion: reduce` desliga tudo que não for essencial para compreender a mudança.

> **Emenda de 05/10/2026 — a contagem de números é a exceção, e ela cabe na própria regra.**
>
> `NumeroAnimado` conta até o valor em 420ms, acima da faixa de 120–200ms. A regra fixa aquela faixa para **transição de estado**, onde o movimento só precisa mostrar que algo mudou de lugar; contagem precisa de mais para ser legível, e abaixo de 300ms vira um borrão que não se lê.
>
> E ela não é animação de entrada no sentido que a regra proíbe. O que a proibição combate é decoração que atrasa a leitura — fade-up por seção, movimento em scroll. Aqui o movimento **é** a informação: ao trocar o período de 7 para 30 dias, a contagem mostra a direção antes de a pessoa ler o valor novo. Isso é resposta a ação, que é exatamente o que a regra permite.
>
> O teto de 420ms vem de Doherty (§3): acima de 400ms a pessoa percebe que esperou. Por isso **o valor final está no DOM desde o primeiro quadro** — no `aria-label`, com o texto que anima escondido de leitor de tela. Quem usa leitor, quem pediu menos movimento, e quem só bateu o olho recebem o número, não a espera por ele.

---

### 1.9 Ícones

**Lucide, traço 1.5.** O traço não é absoluto: o Lucide o escala junto com o tamanho, então 1.5 no viewBox de 24 vira cerca de 1px visual num ícone de 16px. É o que faz o ícone pesar como o corpo de 15px ao lado, em vez de pesar mais.

| Papel | Tamanho | Onde |
|---|---|---|
| `menu` | 20px | Item de navegação, ao lado do rótulo |
| `acao` | 16px | Dentro de botão ou chip |
| `inline` | 16px | Dentro de texto corrido |
| `destaque` | 24px | Cabeçalho de seção vazia, marcador de tipo |

`acao` e `inline` valem o mesmo e continuam separados porque significam coisas diferentes. Se um dia o alinhamento óptico exigir divergir, o lugar de mudar já existe.

**A regra que governa tudo: o ícone nunca carrega significado sozinho.** É o §1.3 ("cor nunca sozinha") aplicado a outro canal. Item de menu é ícone **mais** rótulo. Botão sem texto exige `aria-label` e tooltip. Na dúvida, o ícone é decorativo — e por isso o componente `Icone` nasce `aria-hidden`: quem quer que ele signifique algo precisa dizer isso explicitamente, e é aí que se para para pensar se ele basta. Quase nunca basta.

**O conjunto é curado.** O Lucide traz mais de seis mil glifos; o pacote reexporta uma lista fechada em `packages/ui/src/icones.ts`, nomeada pelo **significado no domínio** e não pelo desenho — `Campanhas`, não `Megafone`. Assim trocar o glifo um dia é uma linha, e a troca chega a todas as telas de uma vez. Importar `lucide-react` direto numa tela não é permitido: é como a interface acumula três desenhos diferentes para a mesma ideia.

---

### 1.10 Mídia e imagem

Criativo é conteúdo do cliente, e conteúdo do cliente chega em qualquer dimensão. Sem proporção fixa, uma grade de criativos vira uma escada.

| Proporção | Valor | Onde |
|---|---|---|
| `quadrado` | 1 / 1 | Criativo de feed, avatar em conteúdo |
| `retrato` | 4 / 5 | Story e Reels — o formato que o público de fato usa |
| `paisagem` | 16 / 9 | Vídeo, aula, prévia de página |
| `capa` | 3 / 1 | Faixa de topo, cabeçalho de curso |

**A caixa nasce com a proporção final, antes de a imagem chegar.** O §4 já proíbe salto de layout ("nada pisca, nada salta de posição") e mídia é a maior fonte desse salto: cada imagem que decodifica empurra a página.

O recorte é por `object-cover`, nunca deformação — um criativo esticado comunica menos que um recortado, e a caixa já tem a proporção em que o anúncio vai rodar.

**Superfície de espera:** `line`. Não `mist`: `mist` é o fundo do app, e uma caixa pintada de `mist` desaparece em toda tela que não seja um card branco. `line` dá 1,20:1 sobre `paper` e 1,12:1 sobre `mist` — visível nas duas sem gritar. Ela **nunca recebe texto**: o rótulo da mídia mora fora da caixa, porque sobre ela o contraste dependeria da imagem que vai chegar, que é o único valor que não se pode calcular por código.

Raio `midia` (8px) em miniatura e avatar. Avatar não é círculo: o §1.5 reserva o totalmente arredondado ao que se aperta, e um avatar circular numa lista convida ao clique que ele não atende.

**Ilustração continua fora** (§4). O que entra é **prévia**: a forma esmaecida do que vai aparecer ali, usada em estado vazio. Não é a mesma coisa — a prévia muda de tela para tela porque o conteúdo muda, enquanto uma ilustração seria a mesma em todas. É o raciocínio do "skeleton com a forma do conteúdo final" aplicado ao vazio.

---

### 1.11 Densidade e composição de página

**Grade de cartões.** Largura mínima de cartão: **260px**. Abaixo disso a miniatura fica pequena demais para dizer o que mostra, e um cartão de mídia que não comunica a mídia perdeu a razão de existir. Gutter de 16px, igual a `espaco.4`.

A grade usa `repeat(auto-fill, minmax(min(260px, 100%), 1fr))` e **não tem breakpoint**. Isso não é economia: responder ao contêiner é mais preciso que responder à janela, porque a mesma grade ocupa larguras diferentes com e sem sidebar. O `min(..., 100%)` é o que impede o estouro no piso de 360px. **O §1.6 continua com ponto único, e nenhum segundo breakpoint foi necessário.**

**Densidade de linha**, em lista e tabela:

| Densidade | Altura | Onde |
|---|---|---|
| `confortavel` | 56px | Padrão — listas que se leem |
| `compacta` | 44px | Tabelas longas de operação |

A compacta vale exatamente o alvo de toque mínimo (§4): é o piso, e chamá-la de compacta deixa explícito que não há nada abaixo dela.

**Hierarquia de página**, de fora para dentro:

1. `CabecalhoDePagina` — um por tela. Título, descrição, e a ação primária à direita.
2. `SecaoDePagina` — agrupa por assunto. Título de seção com ação secundária à direita.
3. `Card` — só quando o grupo precisa de fronteira real.

O §3 já dá a regra: "agrupar por espaço em branco primeiro. Card só quando o grupo precisa de fronteira real. É o antídoto ao 'tudo virou card'." A seção agrupa por espaço; quem precisa de fronteira põe `Card` dentro dela.

**Carrossel.** O §12 do `fluxo-e-navegacao.md` rejeita rolagem lateral **na navegação**, "que é onde se erra o alvo". Em conteúdo a rolagem é o gesto que a pessoa quer, não o sintoma de algo que não coube. O que a torna aceitável é o contrato: a fileira é região focável e nomeada, as setas desabilitam nas pontas em vez de sumirem, não há rotação automática nem laço, e — a cláusula que importa — **nada crítico vive só dentro dele**. Um carrossel esconde conteúdo por definição; o que precisa ser visto vai para uma grade.

**Tabela** é `<table>` com `<th scope>`, não grade de `<div>`. Uma grade obriga quem usa leitor de tela a decorar em qual coluna está, e a tabela de contas do gestor é onde se erra de conta — o risco que o ADR-0002 inteiro existe para conter. Linhas em `raio.estrutura` (0). Sem zebra: o fundo alternado resolve um rastreamento que a altura de linha já resolve, e criaria uma segunda superfície que toda célula colorida passaria a ter de considerar no contraste.

---

## 2. Botões

| Variante | Fundo | Borda | Texto | Uso |
|---|---|---|---|---|
| Primária | `signal-600` | — | branco | A ação principal — **uma por tela** |
| Secundária | `paper` | `line-strong` | `ink` | Ação alternativa |
| Fantasma | transparente | — | `ink` | Ação terciária, barra de ferramentas |
| Perigo | `paper` | `#B91C1C` | `#B91C1C` | Bloquear, excluir, rejeitar |

Estados do primário: base `signal-600` → hover `signal-700` → pressionado `signal-800` → desabilitado `signal-500` com cursor bloqueado.

Tamanhos: `sm` 32px · `md` 40px · `lg` 48px. Raio sempre `999px`.

**Perigo é contornado, nunca preenchido.** Ação destrutiva não deve competir em peso visual com a construtiva — quem está com pressa clica no que pesa mais.

---

## 3. Leis de UI/UX aplicadas

Cada lei virou uma decisão concreta deste produto.

### Tesler — conservação da complexidade
A complexidade do fee e da política de autonomia é irredutível. Ela mora no sistema, não no usuário. O cliente lê `R$ 400 · 20% sobre R$ 2.000`, nunca a tabela de faixas. O operador vê três estados, não uma matriz de permissões.

### Hick e Miller — carga de decisão
O onboarding decide a meta de >60% de conclusão do PRD. **Máximo de 5 perguntas por passo**, agrupadas por tema, com progresso visível. Nunca formulário único e longo.

### Doherty — o limiar dos 400ms
Estudo da IBM de 1982: abaixo de 400ms de resposta, a produtividade dá um salto — não por velocidade, mas por **atenção**. Abaixo do limiar a ferramenta vira extensão do pensamento; acima, abre-se a fresta por onde a atenção escapa.

Os agentes não cabem nesse limite: gerar plano com LLM leva dezenas de segundos. Quando não dá para cumprir o limiar, preserva-se o que ele protege — atenção e sensação de progresso.

**Escada de resposta, válida para toda a interface:**

| Duração | Tratamento |
|---|---|
| < 100ms | Instantâneo — sem feedback |
| 100–400ms | Dentro do limiar — sem spinner |
| 400ms–1s | Mudança de estado do próprio controle |
| 1–10s | Skeleton com a forma do resultado |
| > 10s | **Streaming do conteúdo**, ou segundo plano com notificação |

Geração de plano usa streaming: aparece sendo escrito, e a pessoa lê enquanto gera. Ingestão de métricas de Ads vai para segundo plano — nunca prender alguém olhando processo que não exige presença.

### Zeigarnik e gradiente de meta
Medidor de conclusão de perfil e checklist de primeiros passos, com progresso parcial já concedido na largada. Tarefa incompleta puxa retorno; proximidade do fim acelera a conclusão.

### Pico e fim
O pico deste produto é **"campanha no ar"**. Esse momento ganha tratamento próprio: o que foi ativado, o que acontece agora, quando chega o primeiro relatório.

### Von Restorff — isolamento
Uma coisa marcante por tela. Na fila do gestor é o `DecisionCard`. Todo o resto fica quieto.

### Fitts — alvo e distância
Ação primária grande e no fluxo de leitura. **Ação destrutiva nunca adjacente à primária**, e sempre com confirmação.

### Jakob — familiaridade
Sidebar, tabela, modal e formulário seguem convenção conhecida. A inovação fica no conteúdo, nunca na navegação.

### Postel — robustez na entrada
O campo de link aceita colagem suja: com ou sem `https`, com parâmetro de rastreamento, com espaço sobrando. O sistema normaliza em vez de reclamar.

### Proximidade e região comum
Agrupar por espaço em branco primeiro. Card só quando o grupo precisa de fronteira real. É o antídoto ao "tudo virou card".

### Posição serial
No menu, o que mais importa abre e fecha a lista.

### Estética e usabilidade
Justifica o acabamento — com ressalva: beleza aumenta a *percepção* de usabilidade e pode mascarar problema real em teste. Não substitui teste com usuário.

---

## 4. Regras de interface

**Atribuição.** Conteúdo de agente é marcado por superfície `signal-50`, ícone de atribuição e rótulo textual nomeando quem gerou — três sinais redundantes, nunca a cor sozinha (ADR-0005 decisão 3, emendada em 11/09/2026). O bloco de página inteira leva borda completa em `signal-200`; aninhado num card, dispensa a borda para não empilhar duas molduras. Ação automática mostra qual política a permitiu.

Resposta escrita por uma **pessoa** da equipe não usa nenhum desses sinais: superfície neutra e rótulo próprio. Atribuir a um agente o que alguém escreveu à mão é pior que não atribuir nada.

**Consentimento.** Ação irreversível pede confirmação **nomeando o objeto**: "Bloquear a conta da Padaria Souza?" — nunca "Tem certeza?".

**Vazio é convite.** Todo estado vazio traz uma ação. Ilustração sem saída é decoração.

**Erro é direção.** Diz o que aconteceu e o que fazer, na voz do produto. Não pede desculpa, não é vago.

**Continuidade de verbo.** A ação mantém o nome do botão até o toast: "Aprovar" produz "Aprovado".

**Carregamento.** Skeleton com a forma do conteúdo final. Nada pisca, nada salta de posição.

**Foco.** Sempre visível: 2px em `signal-600` com offset de 2px. Alvo de toque mínimo de 44px.

**Números.** Tabulares e alinhados à direita em coluna. Moeda sempre com `R$` e duas casas. Fee sempre acompanhado da faixa aplicada.

**Cor nunca sozinha.** Todo estado transmitido por cor carrega também forma ou texto (WCAG 1.4.1).

---

## 5. Padrões de escrita

Sentence case. Voz ativa. Verbo que diz o que acontece.

| Situação | Não | Sim |
|---|---|---|
| Botão de envio | "Enviar" | "Enviar solicitação" |
| Confirmação destrutiva | "Tem certeza?" | "Bloquear a conta da Padaria Souza?" |
| Estado vazio | "Nenhum dado encontrado" | "Nenhuma solicitação por aqui. Quando um cliente pedir algo, aparece nesta fila." |
| Erro de link | "URL inválida" | "Não consegui abrir esse link. Confira se o endereço está completo." |
| Sucesso | "Operação realizada" | "Campanha ativada. O primeiro relatório chega em 24 horas." |
| Espera longa | "Carregando..." | "Montando seu plano estratégico. Leva cerca de 40 segundos." |

Erro não pede desculpa e não culpa a pessoa. Estado vazio é convite, não lamento.

---

## 6. As duas superfícies

Mesma biblioteca, mesmos tokens. O que muda é a moldura:

| | `app.semarketize.com` | `gestor.semarketize.com` |
|---|---|---|
| Sidebar | `paper` | `shell-dark` `#1A1D24` |
| Barra superior | `paper` | `shell-dark` `#1A1D24` |
| Conteúdo | `mist` / `paper` | `mist` / `paper` — idêntico |

O operador acessa **todas** as contas de clientes. Num print, numa tela compartilhada ou numa troca rápida de aba, nunca pode haver dúvida sobre qual ferramenta está na mão. É a mesma lógica de ambiente de staging com barra colorida — sinal permanente de contexto perigoso.

**A sequência de telas, os itens de menu e o comportamento de cada superfície estão em `fluxo-e-navegacao.md`.** Este documento define a forma; aquele define o lugar e a ordem.

---

## 7. Inventário de componentes

**Primitivos** — Button (4 variantes × 3 tamanhos), Input, Textarea, Select, Combobox, Checkbox, Radio, Switch, Badge de estado, Avatar, Tooltip. Ícones Lucide com traço 1.5.

**Composição** — Card, Painel, Tabela, Tabs, Dropdown, Modal, Sheet, Toast, Estado vazio, Medidor de progresso, Barra de filtros, Paginação.

**Shell** — Sidebar agrupada com ativo em pílula, Cabeçalho de página, Barra de aviso dispensável, Card de usuário, Marcador de superfície.

**Domínio Marketize** — onde o sistema ganha valor sobre um kit genérico.

*Supervisão e agentes*

| Componente | Papel | RF |
|---|---|---|
| `DecisionCard` | Pedido, proposta do agente, decisão de política, aprovar/rejeitar | RF-14, RF-15 |
| `AgentOutput` | Bloco atribuído à IA | RF-20, RF-22 |
| `AgentActivityLog` | Histórico de ações do agente com entrada, saída e decisão | RF-18 |
| `AutonomyControl` | Automático / requer aprovação / bloqueado, com limites | RF-17, RF-24 |
| `PlanApproval` | Revisão e aprovação do plano pelo cliente | RF-13, RF-21 |
| `UpsellPrompt` | Oferta premium sem bloquear o fluxo | RF-23 |

*Dinheiro e campanha*

| Componente | Papel | RF |
|---|---|---|
| `FeeBreakdown` | Memória de cálculo com a faixa aplicada | RF-26, RF-30 |
| `CampaignStateBadge` | Rascunho, aguardando, aprovada, ativa, pausada | RF-28 |
| `MetricTile` | Número com variação, em tabulares | RF-09 |
| `AdAccountConnect` | Conectar conta Meta por OAuth | RF-31 |
| `SpendCapControl` | Teto de gasto por conta | RF-34 |
| `KillSwitch` | Interromper toda escrita de agente, global e por conta | RF-35 |

`KillSwitch` é o controle mais perigoso do produto e recebe tratamento próprio: variante de perigo, confirmação nomeando o alvo, e estado atual sempre visível — nunca escondido atrás de menu.

*Conta, contexto e solicitações*

| Componente | Papel | RF |
|---|---|---|
| `AuthForm` | Cadastro e login, em dois fluxos separados por superfície | RF-01, RF-02 |
| `OnboardingStep` | Passo do questionário, máx. 5 perguntas | RF-06 |
| `ContextEditor` | Revisar e atualizar contexto, com versão anterior preservada | RF-08 |
| `RequestForm` | Envio de solicitação com tipo, descrição e anexo | RF-10 |
| `RequestTimeline` | Histórico com status e devolutiva | RF-11 |
| `FileUpload` | Upload de criativo próprio | RF-12 |

*Administração*

| Componente | Papel | RF |
|---|---|---|
| `UserTable` | Listar, bloquear, desbloquear, alterar tier | RF-04, RF-19 |
| `AccountSwitcher` | Operador entrando na conta de um cliente — **dispara `audit_log`** | RF-16 |
| `AuditEntry` | Autor, ação, alvo, horário | RF-05 |

*Área de membros*

| Componente | Papel | RF |
|---|---|---|
| `CourseNav` | Hierarquia módulo → curso → aula | RF-40 |
| `LessonView` | Embed do YouTube com marcação de conclusão | RF-40 |
| `ProgressTrack` | Progresso por aula e por usuário | RF-41 |

### 7.1 Requisitos sem componente, por natureza

Estes RFs não geram interface e a ausência é correta — registrada para que a lacuna não seja confundida com esquecimento:

**Backend puro:** RF-03 (RLS), RF-07 (contexto obrigatório na entrada do agente), RF-25 (instruções versionadas em arquivo), RF-27 (base do fee vinda de API), RF-29 (idempotência de webhook), RF-32 (ingestão incremental), RF-33 (escrita idempotente em Ads).

**Canal WhatsApp:** RF-36 (linguagem natural com fallback guiado), RF-37 (confirmação explícita antes de alterar campanha), RF-38 (relatório de performance) e RF-39 (régua de reativação) são padrões de mensagem, não componentes web. Precisam de guia próprio de redação — as regras da seção 5 valem, mas o formato é texto em conversa, sem layout. Fica para a Fase 9.

RF-37 merece nota: a confirmação explícita no WhatsApp é a mesma regra de consentimento da seção 4, adaptada ao canal. Mesmo quando a política permite execução automática, alteração de campanha pede confirmação — no chat não existe o contexto visual que o painel oferece.

---

## 8. Piso de qualidade

Todo componente entregue atende, sem exceção:

- Contraste AA calculado, nunca estimado
- Foco visível ao teclado, e ordem de tabulação coerente
- Alvo de toque de 44px
- Responsivo até 360px de largura
- `prefers-reduced-motion` respeitado
- Nenhuma informação transmitida só por cor
- Rótulo associado a todo campo de formulário
- Estados de carregamento, vazio e erro especificados — **componente sem os três não está pronto**
