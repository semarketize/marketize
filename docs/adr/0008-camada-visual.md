# ADR-0008 — Camada visual: ícones, mídia e densidade

**Status:** Aceito · **Data:** 10/09/2026
**Complementa:** ADR-0005 (§1 a §9). Não revoga nenhuma decisão dele.

## Contexto

O ADR-0005 fixou cor, tipografia, raio, sombra, atribuição de IA, moldura e
tempo de resposta. Nove decisões, todas de fundamento. Nenhuma delas fala de
ícone, de imagem ou de composição de página.

A ausência passou despercebida porque a Fase 0 não tinha telas. Quando as
primeiras dezessete apareceram, o efeito ficou visível: o `docs/design-system.md`
dedicava **uma frase** a ícones — *"Ícones Lucide com traço 1.5"* —, `lucide-react`
nunca havia sido instalado, e o repositório inteiro não continha um único `<svg>`.
Sobre imagem e mídia não havia regra nenhuma, embora `raio.midia` já existisse
sem consumidor e `/configuracoes/negocio` tivesse um card chamado "Criativos" que fala de
fotos e vídeos sem mostrar nenhuma. Sobre densidade e composição havia três
números soltos (sidebar 248px, padding 32px, medida de leitura 720px) e mais
nada — sem grid, gutter, altura de linha ou hierarquia de página.

O vão era estrutural, não um esquecimento: o `design-system.md` cobre valores e
o `fluxo-e-navegacao.md` cobre regiões, e o §0 deste último se proíbe
explicitamente de citar um px. Composição de página caía exatamente entre os
dois.

A comparação que motivou a revisão foi com a Zeely, uma das referências
originais do ADR-0005. O diagnóstico separou duas causas que pareciam uma só:

1. **Os três vãos acima**, que são reais e desta decisão.
2. **As telas estavam vazias.** Das dezessete páginas, a maioria renderizava um
   estado vazio — caixa, título, parágrafo, link. Nenhum dado existia no
   repositório. Comparar isso com um produto em operação mede a ausência de
   conteúdo, não a qualidade do sistema visual. Nenhum design system salva uma
   tela sem conteúdo, e tratar as duas causas como uma teria levado a mexer na
   paleta para resolver um problema de dados.

## Decisão

### 1. Ícones entram, com conjunto curado e regra de acessibilidade

Lucide, traço 1.5, quatro tamanhos (20/16/16/24). O pacote **não reexporta a
biblioteca**: reexporta uma lista fechada, nomeada pelo significado no domínio
(`Campanhas`, não `Megafone`). Trocar o glifo passa a ser uma linha, e a troca
chega a todas as telas.

A regra que governa: **o ícone nunca carrega significado sozinho.** É o §1.3 do
design system ("cor nunca sozinha") aplicado a outro canal. O componente `Icone`
nasce `aria-hidden`; quem quer que ele signifique algo precisa dizer
explicitamente — e é nesse ponto que se para para avaliar se o ícone sozinho
basta, o que quase nunca acontece.

### 2. Mídia ganha proporção nomeada e superfície de espera

Quatro proporções fixas, porque criativo é conteúdo do cliente e chega em
qualquer dimensão. A caixa nasce com a proporção final antes de a imagem chegar:
o §4 já proíbe salto de layout, e mídia é a maior fonte desse salto.

A superfície de espera é `line`, **não `mist`**. A primeira versão usou `mist` e
a revisão da vitrine mostrou o efeito: a caixa existia no DOM, reservava o
espaço certo, e era invisível em toda tela que não fosse um card branco — porque
`mist` é o fundo do app. É o mesmo modo de falha do `line-strong` corrigido na
emenda do ADR-0005: um valor validado contra um fundo só.

### 3. Ilustração continua fora; prévia entra

O §4 diz "ilustração sem saída é decoração", e isso permanece. O que passa a ser
permitido em estado vazio é a **prévia**: a forma esmaecida do que vai aparecer
ali. A distinção não é retórica — a prévia muda de tela para tela porque o
conteúdo muda, enquanto uma ilustração seria a mesma em todas. É o raciocínio do
"skeleton com a forma do conteúdo final" aplicado ao vazio. A ação continua
obrigatória.

### 4. Grades dispensam o segundo breakpoint

Grade de cartões por `repeat(auto-fill, minmax(min(260px, 100%), 1fr))`, largura
mínima de cartão em 260px.

Esta decisão foi tomada duas vezes. A primeira versão adicionava um segundo
breakpoint em 1200px para grades de mídia, com o argumento de que uma galeria
não pode saltar de uma para quatro colunas. O argumento estava certo e a solução,
errada: o dimensionamento intrínseco resolve o mesmo problema **melhor**, porque
responde ao contêiner e não à janela — e a mesma grade ocupa larguras diferentes
com e sem sidebar. **A regra de ponto único do §1.6 fica intacta**, e a emenda
que este ADR ia propor não foi necessária.

### 5. Composição de página em três níveis

`CabecalhoDePagina` (um por tela) → `SecaoDePagina` (agrupa por assunto) →
`Card` (só quando o grupo precisa de fronteira real). Formaliza o que o §3 já
pedia em prosa: "agrupar por espaço em branco primeiro… é o antídoto ao 'tudo
virou card'."

### 6. Carrossel é permitido em conteúdo, sob contrato

O §12 do `fluxo-e-navegacao.md` rejeita rolagem lateral **na navegação**, "que é
onde se erra o alvo". Em conteúdo a rolagem é o gesto pretendido, não o sintoma
de algo que não coube. O contrato: região focável e nomeada, setas que
desabilitam nas pontas em vez de sumirem, sem rotação automática, e nada crítico
vivendo só lá dentro.

### 7. O botão primário continua azul

A referência usa botão preto. O ADR-0005 §2 já recusou preto como cor de ação —
"desperdiça a ligação com a marca que o fundador quer explicitamente" — e nada
nesta revisão mudou esse cálculo. **Da referência tomamos densidade, tratamento
de mídia e composição. Não a paleta.**

### 8. Dados fictícios são andaime, em pacote separado

`packages/fixtures` existe para que os três estados obrigatórios do §8 possam ser
comparados na tela. Nenhum código de produção importa de lá; os tipos não são o
schema; o pacote é apagado quando a origem real chegar. Se algum componente
quebrar nesse dia, o acoplamento estava no componente.

### 9. A vitrine substitui a referência estática

`/estilo`, no app cliente, com `notFound()` em produção. Ela usa os componentes e
os tokens reais, então não pode divergir do código — enquanto
`docs/design-system-reference.html` é estático e passa a mentir na primeira
mudança.

## Consequências

**Positivas.** Os três vãos deixam de ser preenchidos por improviso a cada tela.
O conjunto curado de ícones impede a divergência de vocabulário visual. A grade
intrínseca preserva a regra de breakpoint único. A vitrine dá um lugar para
revisar o sistema **antes** de multiplicá-lo por trinta e quatro telas.

**Negativas e riscos.**
- `lucide-react` é a primeira dependência de runtime do `packages/ui`.
- O `cn` deixou de ser cinco linhas sem dependência e passou a usar
  `tailwind-merge` com configuração derivada dos tokens. Foi necessário: sem a
  configuração, `text-corpo text-muted` resolvia para `text-muted` — o
  `tailwind-merge` padrão apaga o tamanho da fonte porque não distingue nossa
  escala nomeada de uma cor. Adotá-lo sem configurar teria quebrado a tipografia
  da interface inteira sem levantar um erro.
- O conjunto curado precisa de manutenção. Acrescentar é barato; o risco é
  alguém contornar importando o Lucide direto.
- A prévia em estado vazio anda perto da linha que o §4 traçou. A distinção
  entre prévia e ilustração é defensável, mas é uma distinção de julgamento, e
  quem a aplicar mal reintroduz decoração.

## Achado colateral

Ao calcular o contraste dos selos de estado contra as três superfícies onde eles
pousam, apareceu um limite que não estava registrado: **`muted` sobre `signal-50`
dá 4,38:1 e reprova a 1.4.3.** `signal-50` é a superfície de conteúdo de IA
(§1.2), então o risco concreto é o rótulo de atribuição — "Gerado pelo
Estrategista · há 2h" — sair em `muted` por hábito dentro do bloco tingido.

Não é defeito da cor: é um par que não pode existir. Conteúdo de IA é o texto
principal daquele bloco, não um aparte, e se escreve em `ink` (17,94:1). Ficou
registrado como asserção invertida em `packages/ui/test/contraste.test.ts`, no
mesmo espírito do teste das bordas decorativas — o número baixo é fronteira
conhecida, não descuido.

## Alternativas recusadas

**Segundo breakpoint para grades.** Ver decisão 4. Recusada por ser resolvida
melhor por dimensionamento intrínseco, e por corroer a regra do §1.6.

**Ícones em SVG próprio.** Daria controle total e custaria desenho, manutenção e
consistência de traço. O ADR-0005 já escolheu não gastar orçamento de design em
problema resolvido — a mesma lógica que levou à Geist.

**Reexportar o Lucide inteiro.** Mais simples de escrever e garante que, em seis
meses, "campanha" apareça como megafone numa tela, foguete em outra e gráfico
numa terceira.

**Mudar `muted` para resolver o achado colateral.** Escurecer a cor consumiria a
folga de 0,01 registrada sobre `mist` e alteraria um valor documentado em três
lugares, para resolver um par que não deveria existir de qualquer forma.

**Copiar a paleta da referência.** Ver decisão 7.
