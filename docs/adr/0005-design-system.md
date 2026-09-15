# ADR-0005 — Design system e identidade visual

**Status:** Aceito · **Data:** 07/09/2026 · **Emendado em:** 09/09/2026 (decisão 4)

## Contexto

A task T0.15 da Fase 0 prevê a base do design system, mas nenhuma definição visual existia. O produto tem duas superfícies com perfis de risco opostos (ADR-0002), muita tabela de valores em R$, e um fluxo central de aprovação humana sobre ações de agente (ADR-0004).

Direção dada pelo fundador: minimalista e tecnológico, dominância de branco, bordas arredondadas, azul da marca presente em botões e detalhes. Referências de estilo: Zeely AI e Squad.

**Divergência encontrada nos ativos de marca:** os quatro arquivos de logotipo em `.images/logotype/` usam dois azuis diferentes — wordmark em `#2727FA` HSL(240°, 95%, 57%) e ícone em `#2153DD` HSL(224°, 74%, 50%). Dezesseis graus de matiz e vinte e dois pontos de saturação de diferença. Não é possível montar um sistema de tokens sobre duas primárias conflitantes.

## Decisões

### 1. Azul oficial: `#2727FA`, do wordmark

O wordmark é a expressão principal da marca. E 240° puro é substancialmente mais proprietário que o azul royal de 224°, que fica perto demais do azul genérico de rede social e dashboard corporativo.

**Consequência:** o arquivo `ícone-da-logo-azul-da-marketize.webp` está divergente e precisa ser regerado. Registrado como pendência aberta.

### 2. O azul é a cor de ação

Botão primário, link, anel de foco, item ativo de navegação, estado selecionado, preenchimento de progresso.

A disciplina que impede a saturação é uma regra única: **azul é o que a pessoa pode acionar.** Superfície grande, texto corrido e estrutura permanecem em branco e cinza.

Rampa tonal derivada e verificada: `signal-600` #2727FA no repouso (7,62:1 com texto branco), `signal-700` #0909DF no hover (9,92:1), `signal-800` #0909AF no pressionado (12,58:1). Toda a escala de interação passa AA com folga.

### 3. Atribuição de IA por três sinais, nunca por cor

Uma versão anterior desta decisão usava o azul como marcador semântico de "isto foi gerado pelo agente". Foi descartada por dois motivos: o azul passou a ser cor de ação, e — mais importante — **informação transmitida só por cor viola a WCAG 1.4.1.**

A atribuição usa três sinais redundantes: superfície `signal-50`, ícone de atribuição, e rótulo textual nomeando quem gerou. Num produto onde o agente influencia gasto de mídia do cliente, saber o que veio da máquina é requisito de confiança, não detalhe estético.

**Emenda de 11/09/2026 — o segundo sinal deixa de ser o filete.** A versão original usava um filete `signal-600` de 2px à esquerda. Ele cumpria a redundância e lia mal: borda pesada num lado só parece sombra cortada, e dentro de um card produz caixa-dentro-de-caixa. O **ícone** ocupa o mesmo papel — é forma, não cor, então sobrevive ao daltonismo e à impressão em preto e branco — sem desenhar uma aresta que não delimita nada. O bloco de página inteira ganhou borda completa em `signal-200`, que é o token que o §1.2 já reservava a borda em superfície tingida.

A emenda mexe na **geometria, não no princípio**: continuam sendo três sinais redundantes, e nenhum deles é a cor sozinha.

**Correção que veio junto.** A mesma caixa vinha sendo usada para a resposta escrita por uma pessoa da equipe, o que atribuía a um agente o que alguém escreveu à mão. Atribuição errada é pior que atribuição ausente — ela afirma algo falso sobre quem decidiu. Resposta humana passa a ter bloco próprio, em superfície neutra e sem nenhum sinal de IA.

### 4. Dois níveis de borda, por exigência de acessibilidade

A WCAG 1.4.11 exige 3:1 no limite de um componente de interface. A escala de cinzas foi calculada inteira: nenhum tom claro alcança o limite — `#E8EAEE` dá 1,20:1, `#9BA3B0` dá 2,54:1, e o limiar real fica em torno de `#92949A`.

A borda de hairline elegante que as referências usam **reprova em campo de formulário.** Solução: `line` `#E8EAEE` fica restrita a divisores decorativos, que são isentos; `line-strong` marca todo limite que a pessoa precisa enxergar para operar.

**Emenda de 09/09/2026 — `line-strong` passa de `#8A919C` para `#7C838E`.**

O valor original foi verificado contra `paper` apenas, onde dá 3,18:1 — sobra de 0,18 sobre o mínimo da WCAG 1.4.11. Contra as demais superfícies do próprio sistema ele reprova: `mist` 2,96:1, `signal-50` 2,88:1, `signal-100` 2,51:1. Como `mist` é o fundo do app, o token criado para resolver contraste de borda de campo falhava justamente no caso mais comum.

`#7C838E` passa nas quatro superfícies, com pior caso de 3,02:1 sobre `signal-100`, e preserva a distância entre canais do original — B +18 e G +7 sobre R —, mantendo o viés frio.

O erro não estava no valor e sim no método: um fundo só. A correção estrutural é que o contraste agora é calculado em teste, cobrindo cada token contra cada superfície onde pode pousar. Achado por `packages/ui/test/contraste.test.ts` na Fase 0, antes de existir qualquer componente — o retrabalho foi zero.

Copiar a estética da referência sem esse ajuste seria copiar junto a falha dela.

### 5. Raio como hierarquia, não como valor único

Pílula para o que se aperta, 16px para contêiner, 12px para o que abre ou recebe texto, 8px para mídia, zero para estrutura. O raio informa a natureza do elemento; um valor único em tudo não informa nada.

### 6. Sombra apenas onde há altura real

Cards separam-se por borda, não por sombra. Sombra fica reservada a dropdown, popover, modal e toast — o que de fato flutua sobre a página. Sombra idêntica sob todo card é decoração fingindo de física.

### 7. Tipografia: Geist, família única

Licença livre, neo-grotesca, registro tecnológico compatível com a direção. Algarismos tabulares nativos resolvem as colunas de moeda sem trazer uma segunda família — usar monoespaçada para rótulo pequeno é maneirismo, não função.

Corpo em 15px em vez dos 14px habituais: o público é dono de restaurante, clínica e barbearia.

### 8. As duas superfícies são visualmente distinguíveis

Mesma biblioteca e mesmos tokens; o gestor carrega tom frio escuro na moldura (sidebar e barra superior).

Não é preferência estética. O operador acessa todas as contas de clientes. Num print, numa tela compartilhada ou numa troca rápida de aba, nunca pode haver dúvida sobre qual ferramenta está na mão — mesma lógica de ambiente de staging com barra colorida.

### 9. Escada de resposta derivada do limiar de Doherty

Abaixo de 400ms a interface deve parecer instantânea. Acima disso, o tratamento é definido por faixa de duração, culminando em streaming para o que passa de 10 segundos — caso da geração de plano por LLM, que leva dezenas de segundos e não tem solução de engenharia.

Isso liga o ADR-0004 (streaming decidido por motivo técnico) a um requisito de interface: o plano aparece sendo escrito, e a pessoa lê enquanto gera. A aprovação do plano é o ponto de maior valor da jornada e o PRD mira >50% de conversão nesse passo — spinner de 40 segundos ataca diretamente essa métrica.

## Consequências

### Positivas
- Paleta enxuta, com contraste calculado por código e nada abaixo de AA
- O azul amarra a interface à marca sem saturar, porque tem uma regra clara de uso
- Atribuição de IA correta em acessibilidade e mais legível para todos
- Raio e sombra carregam informação em vez de decorar
- Superfície administrativa inconfundível, o que reduz risco operacional

### Negativas e riscos
- `line-strong` é visivelmente mais pesada que a hairline da referência, e a emenda de 09/09 a deixou mais pesada ainda. É o preço da conformidade; a alternativa seria um formulário que exclui parte dos usuários
- Uma família tipográfica só exige disciplina de peso e tamanho para criar hierarquia, sem apelar para contraste de família
- Manter duas molduras adiciona um eixo de variação ao shell — contido, porque só a moldura muda
- O ícone de marca continua divergente até ser regerado

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Azul `#2153DD` do ícone | Próximo demais do azul genérico de SaaS e rede social; perde distinção |
| Harmonizar num terceiro azul | Descartaria as duas versões existentes sem ganho sobre adotar uma delas |
| Preto como cor de ação (padrão Zeely) | Elegante, mas desperdiça a ligação com a marca que o fundador quer explicitamente |
| Azul como marcador semântico de IA | Viola WCAG 1.4.1 ao transmitir informação só por cor |
| Inter como tipografia | Segura e ubíqua — e por isso não adiciona identidade |
| Monoespaçada para dados | Tabulares do Geist resolvem sem uma segunda família |
| Superfícies idênticas | Mais simples de manter, mas torna cliente e gestor indistinguíveis num print |
