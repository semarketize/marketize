# ADR-0016 — O portal do cliente numa página, sem menu lateral

**Status:** Aceito · **Data:** 04/10/2026
**Emenda:** `docs/fluxo-e-navegacao.md` §5.1 (substituída) e §8 (arquétipo novo) · `ADR-0007` §1 (o modo dashboard ganha conteúdo definido)

## Contexto

O ADR-0013 decidiu que **o produto é o agente no WhatsApp** e que as interfaces web são apoio, alcançadas por link que o agente manda — "nunca por alguém decidir abrir um site".

O portal do cliente não foi construído assim. Ele tem barra lateral fixa de 248px, três itens de uso, uma categoria "Marketize Tools" com cinco ferramentas anunciadas, e um rodapé com sino de notificações e card de conta. A §5.1 do `fluxo-e-navegacao.md` carrega três revisões de setembro de 2026 argumentando essa composição em detalhe: por que três itens e não cinco, por que o item usa 13px contra os 15px do corpo, por que a sidebar voltou de 264px para 248px com 17px de folga medidos em navegador, por que o sino abre painel e não página.

**Todo esse raciocínio supõe uso diário.** A densidade menor do menu existe porque "item de menu não se lê, se reconhece — a pessoa mira um alvo que já sabe onde fica". Isso descreve alguém que abre o portal todo dia e decorou onde as coisas estão. O ADR-0013 descreve o oposto: alguém que recebe um link, olha uma coisa, e volta para a conversa.

Para esse uso, a barra lateral é moldura permanente cobrando 248px de uma visita pontual, e um mapa de navegação para quem não veio navegar.

Verificado antes de decidir: **nenhuma das cinco investidas contra o gargalo dos 40%** (`fluxo-e-navegacao.md` §7) depende do menu. Todas são de fluxo — revelar o fee antes da aprovação, pré-enquadrar a conexão, nomear os quatro desfechos, escape humano na terceira falha, paralelizar criativo e conexão. Tirar a barra não toca em nenhuma.

## Decisão

### 1. A `/` é um painel único, em quatro faixas

```
┌──────────────────────────────────────────┐
│  Olá, Marcos                             │
│  Padaria Souza · Belo Horizonte          │
├──────────────────────────────────────────┤
│  [ hoje · 7 dias · 30 dias · mês · ⇄ ]   │
│  ┌────────┐ ┌────────┐ ┌────────┐        │
│  │ gasto  │ │ result.│ │ custo  │        │
│  └────────┘ └────────┘ └────────┘        │
├──────────────────────────────────────────┤
│  Acessos rápidos                         │
│  ┌──────────┐┌──────────┐┌──────────┐    │
│  │ Anúncios ││  Plano   ││Criativos │    │
│  └──────────┘└──────────┘└──────────┘    │
│  ┌──────────┐┌──────────┐┌──────────┐    │
│  │Cobranças ││Solicitaç.││ Aprender │    │
│  └──────────┘└──────────┘└──────────┘    │
├──────────────────────────────────────────┤
│  O que tem de novo                   (3) │
│  ● Campanha X subiu              2h      │
│  ● A equipe respondeu seu pedido 1d      │
└──────────────────────────────────────────┘
```

O seletor de período reaproveita o que já existe: `PeriodoDeRelatorio`, `ROTULO_DO_PERIODO` e o controle com faixa de datas à mão que está em `ListaDeCampanhas`. Ele muda a tela na hora, então é componente de cliente — a página busca em `_dados/` e passa por prop.

### 2. A saudação é válida aqui, e o argumento contra ela continua válido lá

O comentário de `app/(app)/page.tsx` diz: *"Saudação ocupa a linha de maior peso da tela para dizer nada."* A frase anterior limita o escopo: *"no modo pendente, o título **é** essa coisa — não uma saudação."*

Os dois convivem. No modo pendente existe uma única coisa a fazer, e ela merece a linha de maior peso. No modo ativado não existe pendência única, e a linha de maior peso passa a servir para orientar quem chegou por um link: quem sou, em qual negócio estou.

### 3. Os dois modos continuam dois

O ADR-0007 §1 decidiu "uma rota, dois modos" e declarou um limite: *"dois modos mais o slot condicional. Um terceiro modo é gatilho para revisitar esta decisão, não para adicionar mais um `if`."*

O limite é respeitado. Antes da ativação, a `/` continua sendo a jornada de cinco passos com o slot de próximo passo — **métrica zerada não é informação, é a pergunta que ainda não existe**, e três cartões marcando `R$ 0,00` para quem nem respondeu o briefing seriam estado vazio sem ação, que o `design-system.md:195` proíbe.

O que esta decisão faz é dar conteúdo definido ao modo que o ADR-0007 §1 já previa: *"O slot desaparece quando não há nada pendente — e aí `/` é o dashboard."* O ADR dizia que existia um dashboard; não dizia o que tinha dentro.

### 4. As rotas internas continuam, e perdem a moldura

As 29 rotas ficam. O acesso rápido leva à rota que já existe, e o agente continua podendo mandar link direto para uma tela — que é o §11 (deep links) e a razão de `/configuracoes/negocio/criativos/instagram` ter endereço próprio.

**Dentro delas não há moldura nenhuma:** nem barra lateral, nem barra de topo. O que ancora é a volta nomeada no alto do conteúdo — "← Início", "← Meu negócio", "← Gerenciador de anúncios". Decisão do Marco, entre a barra de topo fina e isso.

> **Isso não existe em todas as telas hoje, e é trabalho desta decisão, não premissa dela.** Verificado em 04/10/2026: as telas de **segundo nível** têm a migalha (`/anuncios/{id}`, `/configuracoes/cobrancas`, `/configuracoes/negocio/criativos`, `/configuracoes/negocio/criativos/instagram`, `/configuracoes/solicitacoes/{id}`), mas **nenhuma das sete de primeiro nível** tem — `/`, `/anuncios`, `/aprender`, `/configuracoes`, `/plano/midia`, `/plano/estrategico`, `/ativar`. Elas eram alcançadas pelo menu, e o menu era a volta.
>
> Com a barra fora e sem migalha, quem abre `/anuncios` por link do agente não tem **nenhum** caminho de volta na interface, só o botão do navegador. As seis telas internas de primeiro nível ganham "← Início"; a `/` não ganha nada, porque ela é o início.

### 5. O nome do negócio sai da moldura e vai para o ponto da decisão

Isto é consequência direta do §4 e é a parte que não pode ser esquecida. O CLAUDE.md tem o invariante:

> **Um usuário pode ter vários negócios**, e isso cria um passo de escolha de conta — que é exatamente onde campanha sobe na conta errada. O agente **nomeia o negócio** em toda ação com dinheiro: nunca "confirma?", sempre "confirma subir R$ 500 na Padaria Souza?".

Sem barra, o nome do negócio não está mais visível em toda tela. **A troca é favorável, não uma perda:** nome em moldura fixa é exatamente o que o olho aprende a ignorar; nome dentro do botão de confirmação, não.

As três telas com dinheiro passam a nomear o negócio no ponto da decisão:

| Tela | Onde |
|---|---|
| `/plano/midia` | Na `BarraDeAprovacao`, junto do valor e da taxa |
| `/ativar/pagamento` | Na confirmação, antes de gerar a cobrança |
| `/anuncios` | No passo final de criar campanha, junto da verba |

### 6. Novidade vive na home, e só lá

O sino sai do rodapé da barra e as notificações viram a quarta faixa da `/`. O modal de leitura (`LeitorDeNotificacao`, com as três formas por origem — equipe, agente, sistema, conforme a §5.1 antiga) continua valendo sem mudança, e a regra de que abrir para ler **é** ter lido também.

**A consequência a declarar: sem moldura, não há sino nas telas internas.** Novidade só se vê na `/`. Para um portal de apoio isso é coerente — quem chega por link do agente quer ver uma coisa específica, e o que mudou já estava na conversa. Para um SaaS de uso diário seria perda.

### 7. O gestor não muda

`gestor.semarketize.com` mantém a barra lateral. Lá o uso é diário, o operador salta entre contas o dia inteiro, e a §5.2 (seis itens em dois grupos) foi argumentada para esse uso. A `Moldura` em `packages/ui` tem variante `'cliente' | 'gestor'` e continua servindo a segunda.

## Consequências

### Positivas

- O portal passa a ter a forma do uso que o ADR-0013 descreve, em vez da forma de um SaaS que ninguém vai navegar.
- Ganho de responsivo de graça: sem barra, não há gaveta para abrir no celular, e o §12 fica mais simples.
- O conteúdo recupera 248px em toda tela.
- O nome do negócio passa a aparecer onde ele protege de verdade.

### Negativas e riscos

**Risco 1 — Descoberta.** Sem menu persistente, quem está numa tela interna não vê o que mais existe; precisa voltar à `/`. É aceito porque o caminho previsto é o agente mandar o link, não a pessoa procurar. **O custo a vigiar:** se aparecer pedido de ajuda do tipo "onde eu vejo X", é esta decisão que se revisita primeiro.

**Risco 2 — Novidade invisível fora da home.** Descrito no §6.

**Risco 3 — A §5.1 tinha raciocínio bom, e parte dele morre.** Os 248px medidos, a densidade de 13px, a escolha de popover em vez de página para o sino: tudo isso foi decidido com cuidado e sai de cena. **Fica no documento como histórico, marcado como substituído**, porque a tentação de recolocar uma barra lateral volta toda vez que alguém sentir falta de navegação — e aí o que importa é saber que a barra foi removida por decisão, não por esquecimento.

**Risco 4 — A variante clara da `Moldura` fica órfã.** Nada no app cliente a usa depois disto, fora a Vitrine. Não é removida agora: `/estilo` é o portão onde o padrão visual se aprova, e um componente que só vive lá continua documentando uma possibilidade. Se ela não ganhar consumidor até o fim da Fase 9, é lixo e sai.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Manter a barra lateral | Moldura permanente de 248px para uma visita pontual, e mapa de navegação para quem não veio navegar |
| Tudo numa página só, seções por âncora | Removeria as 29 rotas, e com elas os deep links que o agente usa (§11). O agente só poderia mandar `/#secao`, perdendo o endereço próprio que faz "seus posts estão aqui: <link>" funcionar |
| One-page também antes da ativação | Três cartões marcando `R$ 0,00` para quem não respondeu o briefing: estado vazio sem ação, proibido pelo `design-system.md:195` |
| Barra de topo fina e fixa | Resolveria volta, contexto e sino em 56px. Recusada pelo Marco; a migalha que já existe em cada tela faz a volta, e o nome do negócio migra para o ponto da decisão (§5) |
| Barra de topo com menu suspenso | Reintroduz um menu, que é o que esta decisão remove |
