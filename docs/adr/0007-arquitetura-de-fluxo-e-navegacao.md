# ADR-0007 — Arquitetura de fluxo e navegação

**Status:** Aceito · **Data:** 09/09/2026
**Especificação derivada:** `docs/fluxo-e-navegacao.md`
**Emendado em 04/10/2026** — §1: o modo dashboard ganha conteúdo definido pelo [ADR-0016](0016-o-portal-do-cliente-numa-pagina.md), e o portal do cliente perde o menu lateral. Os dois modos continuam dois.

## Contexto

O projeto tinha contrato visual (`design-system.md`: tokens, 22 componentes de domínio, 12 leis de UX aplicadas) e tinha requisitos (`PRD.md`: RF-01 a RF-43, jornadas §7). Não tinha nada entre os dois.

Varredura no repositório confirmou: nenhum inventário de telas, nenhum item de menu nomeado, nenhuma sequência de telas, nenhum estado de página, nenhuma UX para o `AccountSwitcher`. A regra "no menu, o que mais importa abre e fecha a lista" (`design-system.md:182`) existia sem a lista existir.

Sem isso, a Fase 1 começaria com alguém inventando navegação no meio do código — exatamente o que a lei de Jakob (`design-system.md:173`) proíbe: *a inovação fica no conteúdo, nunca na navegação.*

As seis decisões abaixo são **interdependentes** — onde mora a aprovação determina o modo da home, que determina o formato da ativação. Por isso um ADR único, e não seis. Há precedente: o ADR-0005 registra nove decisões.

---

## Decisão

### 1. A home do cliente é um estado, não duas rotas

**Pergunta:** o que o cliente vê em `/` antes de ter campanha?

| Alternativa | Por que não |
|---|---|
| `/onboarding` separado, `/` sempre dashboard | O dashboard fica vazio por dias ou semanas. Estado vazio sem ação viola `design-system.md:195` ("todo estado vazio traz uma ação") |
| Redirecionar por estado da conta | Deep link de e-mail aterrissa no lugar errado, o botão voltar quebra, e a pessoa nunca consegue olhar adiante para ver onde isso vai dar |

**Decidido: uma rota, dois modos, dirigidos pelo estado da conta.**

O topo de `/` tem um **slot de próximo passo** que renderiza a única ação pendente do estado atual, com o checklist da jornada abaixo. O slot desaparece quando não há nada pendente — e aí `/` é o dashboard.

Isso aplica Zeigarnik e gradiente de meta (`design-system.md:160-161`): tarefa incompleta puxa retorno, e o progresso parcial já vem concedido na largada.

**Custo aceito:** `/` tem duas responsabilidades e mais lógica de estado que uma rota simples. É o preço de nunca mostrar tela vazia a quem ainda não ativou — que é o público inteiro dos primeiros 60% do funil.

**Limite:** dois modos mais o slot condicional. Um terceiro modo é gatilho para revisitar esta decisão, não para adicionar mais um `if`.

> **Emenda de 04/10/2026 — o modo dashboard ganhou conteúdo, e o limite continua respeitado.** Esta decisão dizia que existe um dashboard ("o slot desaparece quando não há nada pendente — e aí `/` é o dashboard") e não dizia o que tem dentro. O [ADR-0016](0016-o-portal-do-cliente-numa-pagina.md) define: saudação, métricas com filtro de período, acessos rápidos e novidades, **sem barra lateral em volta**. Continuam dois modos — antes da ativação a `/` segue sendo a jornada, porque métrica zerada é estado vazio sem ação.

---

### 2. Onboarding em 3 passos, com progresso concedido e autosave por passo

**Pergunta:** os 8 campos de `PRD.md:113` viram quantos passos?

| Alternativa | Por que não |
|---|---|
| 2 passos de 4 | Cabe no teto de 5 (`design-system.md:141`), mas o medidor só tem dois incrementos e o gradiente de meta quase não opera |
| 8 passos de 1 | Sensação de infinito. Cada avanço é uma nova chance de sair |

**Decidido: 3 passos temáticos, 3-3-2.**

1. **Seu negócio** — segmento, região, ticket médio
2. **Quem você quer alcançar** — público, oferta principal, diferencial
3. **Onde você quer chegar** — objetivo, verba pretendida

Fica abaixo do teto de 5 por passo; o agrupamento é temático de verdade e não arbitrário (proximidade, `design-system.md:178`); três incrementos fazem o medidor funcionar.

**Duas regras que vêm junto, e são a parte que importa:**

1. **O medidor começa em 1/4, não em zero.** Criar a conta já conta como passo cumprido — progresso concedido na largada (`design-system.md:161`).
2. **Autosave ao avançar de passo.** Contexto parcial é estado válido e retomável, não lixo.

**Custo aceito:** o autosave obriga o módulo `business-context` (Fase 1) a versionar rascunho incompleto, não só contexto completo. É trabalho de schema que não estava previsto em `ROADMAP.md` Fase 1. Vale: sem ele, quem sai no passo 2 volta ao passo 1, e a régua de reativação (RF-39) não tem para onde apontar.

---

### 3. Aprovação do plano em página própria, barra fixa, sem botão de rejeitar

**Pergunta:** onde o cliente aprova, e o que acontece se ele não gosta?

| Alternativa | Por que não |
|---|---|
| Modal sobre a home | Não segura documento longo com rolagem, não é linkável de e-mail nem de WhatsApp, e não sobrevive a um refresh no meio de um stream de 40s |
| Inline expansível na home | Mistura o pico do produto (`design-system.md:163`) com o resto da tela. Von Restorff (`design-system.md:167`) exige uma coisa marcante por tela, e a home já tem o slot de próximo passo |

**Decidido: rota própria — `/plano/estrategico` e `/plano/midia`.** Com três especificações:

**a) A barra `PlanApproval` é fixa no rodapé da coluna de leitura**, não só no fim do documento. Fitts (`design-system.md:169-170`): ação primária no fluxo de leitura, alcançável em qualquer ponto de rolagem. Se aprovar exige rolar 3.000 palavras, isso ataca direto a meta de >50%.

**b) Não existe botão "Rejeitar".** As duas ações são **"Aprovar plano"** (primária) e **"Pedir ajustes"** (secundária, afastada, gerando um `request` pré-preenchido). Rejeitar é beco sem saída que vaza o funil; pedir ajuste mantém a pessoa dentro e converte a objeção em item de fila com prazo.

**c) Enquanto o plano gera, a página já existe e streama** (`design-system.md:156`), com a barra desabilitada e o texto de espera do padrão de escrita (`design-system.md:222`).

**Divergência declarada:** RF-21 (`PRD.md:177`) diz "aprova **ou rejeita**". Modelar rejeição como pedido de ajuste satisfaz o requisito funcional — o plano não avança sem aprovação — mas muda a interface. Fica registrado aqui como divergência consciente, para não ser descoberto como bug depois.

**Custo aceito:** gera carga na fila do gestor sem orçamento de prazo previsto. Ver Consequências.

---

### 4. Ativação é um painel de 3 requisitos paralelos, não um wizard

**Pergunta:** como o cliente atravessa conta conectada + criativo + fee pago sem travar?

| Alternativa | Por que não |
|---|---|
| Wizard sequencial (leitura literal de `PRD.md:116-119`) | Esconde a linha de chegada; cada passo é lido como obstáculo novo e desconhecido; e travar no passo 1 (caso "Instagram pessoal" do ADR-0003 §8) impede de fazer os outros dois |
| Três telas separadas alcançadas pelo menu | Ninguém entende que os três juntos é que ativam |

**Decidido: uma tela `/ativar`, três linhas de requisito, sempre as três visíveis, cada uma com seu próprio estado.**

Zeigarnik e gradiente de meta (`design-system.md:160-161`) só funcionam quando a distância restante é visível inteira. E a paralelização salva o caso da conexão travada: o cliente sobe o criativo enquanto resolve o Instagram.

**Custo aceito:** três coisas na tela tensiona Von Restorff. Mitigação: **só a linha bloqueante do momento tem botão primário**; as outras duas mostram estado e ação secundária. A tela tem três linhas mas uma única ação primária, como `design-system.md:120` exige.

---

### 5. O operador nunca entra no app do cliente

**Pergunta:** como o `AccountSwitcher` funciona sem virar vazamento de contexto?

| Alternativa | Por que não |
|---|---|
| Impersonação — operador jogado dentro de `app.semarketize.com` | Máxima fidelidade, e **destrói a moldura escura** (`design-system.md:238`) exatamente quando ela mais importa. Exige sessão de operador dentro do bundle do cliente, borrando a fronteira do ADR-0002 |

**Decidido: read-through.** Os dados do cliente renderizam **dentro da moldura do gestor**, em `/contas/{id}/…`. RF-16 ("acesso completo, com todas as funcionalidades daquela conta") é atendido porque `packages/ui` é compartilhado — são os mesmos componentes de domínio, outra moldura.

**Quatro regras que impedem o vazamento de contexto:**

1. **Barra de contexto permanente**, com o nome do cliente por extenso: "Você está vendo dados de {nome}". Texto, não só cor (`design-system.md:207`). Nunca só avatar, nunca só na sidebar.
2. **Trocar de conta sempre volta para `/contas/{id}`** (visão geral), nunca para a página equivalente da conta anterior. Carregar a rota entre contas é literalmente como se aprova a coisa errada na conta errada. Custa um clique; vale.
3. **Sair do contexto é ação explícita e nomeada** — "Sair da conta de {nome}". Não existe saída implícita clicando no logo.
4. **O registro em `audit_log` daquela sessão é visível para o próprio operador**, dentro do contexto. Saber que está sendo registrado é o que faz o log funcionar como dissuasor — e é honesto.

**Custo aceito:** o operador nunca vê literalmente a tela do cliente, o que dificulta suporte do tipo "o botão não aparece pra mim". Mitigação: `/contas/{id}` mostra o estado de ativação da conta, que explica a maioria dessas dúvidas.

---

### 6. A home do gestor é a fila, ordenada por idade

**Pergunta:** o que o operador vê ao abrir?

| Alternativa | Por que não |
|---|---|
| Dashboard de métricas de operação | Bonito, somente leitura, e compete com a única coisa que tem prazo |

**Decidido: a fila, direto.** `design-system.md:167` já nomeia o `DecisionCard` como a coisa marcante da tela do gestor — a home ser a fila é o corolário disso, que faltava escrever.

**Ordenação padrão: idade decrescente, mais antiga no topo.** Não por conta, não por tipo. A promessa é de tempo (mediana < 4h úteis); ordenar por idade coloca no topo o que está em risco de estourar. Filtro por conta e tipo existe (RF-14), mas não é o padrão.

**O cabeçalho da fila mostra exatamente três números:** pendentes, idade da mais antiga em horas, resolvidas hoje. Qualquer quarto número vai para outra página.

**Custo aceito:** o administrador não tem home própria — cai na fila também. Aceitável no MVP, onde é a mesma pessoa. Separar depois vira ADR novo.

---

## Consequências

### Positivas
- Nenhuma tela do produto nasce sem job-to-be-done declarado e sem ação primária única
- As 12 leis do `design-system.md` §3 saem do abstrato e viram sequência concreta
- Os 22 componentes de domínio ganham tela; componente sem tela vira sinal de tela faltando ou componente sobrando
- As três jornadas do `PRD.md` §7 passam a ter sequência de telas, o que dá base direta para os testes E2E de `SPEC.md:231`

### Negativas e riscos

**Risco 1 — "Pedir ajustes" cria carga de fila sem orçamento de prazo.** Se 40% dos clientes pedirem ajuste no plano, a promessa de mediana < 4h úteis quebra com volume baixíssimo. Precisa de estimativa e gatilho de revisão antes da Fase 4, não em produção.

**Risco 2 — Documento escrito antes de qualquer código vira ficção.** Zero linhas existem hoje. Mitigação: os critérios de aceite das Fases 1, 2, 3 e 6 do `ROADMAP.md` passam a citar telas nomeadas. Se o documento não alimenta o roadmap, ele é decoração.

**Risco 3 — Convite involuntário a inventar componente.** Trinta e quatro telas contra 22 componentes disponíveis. Regra fixada no documento derivado: **tela que exige componente fora do inventário é sinal de replanejar a tela, não de criar componente.**

**Risco 4 — O fluxo de ativação está bloqueado no Q6.** ~~Se a base de cálculo do fee fechar em "valor aportado", o cliente precisa abastecer a conta de anúncios **antes** de o fee ser calculável — e isso acontece numa plataforma que não é nossa. Os três requisitos da Decisão 4 deixam de ser paralelos: o fee passa a depender da conexão.~~

**Resolvido em 24/09/2026 pelo ADR-0009**, e a favor deste ADR: a base é a **verba declarada**, que não depende de conexão nenhuma. Os três requisitos da Decisão 4 permanecem paralelos, como este documento desenhou. A segunda ramificação não precisa ser construída.

**Risco 5 — Segundo nível de navegação no contexto de conta tensiona Jakob.** Precisa parecer padrão conhecido (migalha e abas), não invenção. É o ponto do documento mais fácil de errar por excesso de criatividade.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Seis ADRs separados, um por decisão | As decisões são interdependentes; separá-las obrigaria referências cruzadas que escondem o acoplamento real |
| Registrar tudo dentro de `fluxo-e-navegacao.md` | O "porquê" ficaria misturado à especificação, e é justamente o que alguém re-decide em seis meses |
| Seção nova dentro de `design-system.md` | O design system já tem 326 linhas de tokens e componentes. Misturar fluxo torna os dois mais difíceis de achar |
| Adiar o documento para a Fase 2, quando houver telas | Fase 1 já constrói o onboarding. Sem decisão de fluxo, ela seria construída por improviso e refeita depois |
