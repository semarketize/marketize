# ADR-0013 — O WhatsApp é o produto; o painel é apoio

**Status:** Aceito · **Data:** 02/10/2026
**Emenda:** `ROADMAP.md` (ordem das fases) · `PRD.md` §4 e §6 · `SPEC.md` (ordem de construção)

## Contexto

Em 02/10/2026 o repositório tinha **43 mil linhas construídas e nenhuma delas era o produto**. Painel do cliente, painel do gestor, design system e fixtures estavam de pé; `packages/agents`, `packages/ads`, `packages/whatsapp` e `apps/worker` não existiam.

O ROADMAP explica como isso aconteceu sem ninguém errar: ele colocava o WhatsApp na **Fase 9 de 11**. As Fases 1 a 3 eram portal, e o canal do produto vinha depois de dois painéis inteiros, dos dois agentes e da integração com a Meta.

O MND sempre disse que o agente é acessível pelo WhatsApp e que o canal "não é só suporte". O PRD traduziu isso como duas superfícies pares — a persona do dono de negócio lista `app.semarketize.com` **e** WhatsApp, lado a lado. É essa paridade que produziu a ordem invertida: se as duas superfícies valem igual, tanto faz qual vem primeiro, e o portal veio porque é mais fácil de desenhar.

Elas não valem igual. O público-alvo é dono de negócio físico local com baixa maturidade digital — o mesmo que o MND descreve confundindo "estar no digital" com "postar no Instagram". Esse cliente não abre painel. Ele responde mensagem, e responde por áudio.

## Decisão

### 1. O produto é o agente no WhatsApp

Tudo que o cliente precisa fazer, ele faz conversando: pedir, aprovar, pagar, perguntar como foi. O painel existe para o que a conversa não resolve bem, e é alcançado por **link que o agente manda** — nunca por alguém decidir abrir um site.

### 2. A ordem de construção se inverte

O canal sai da Fase 9 e passa a ser a primeira coisa depois da fundação. A ordem nova está no `ROADMAP.md`; o resumo é que o WhatsApp, o briefing por conversa e os agentes vêm antes dos painéis.

**As telas já construídas não voltam para o fim da fila.** Elas existem, revisadas e testadas. O que as fases de painel passam a significar é **ligar dado real no que já está desenhado**, não desenhar.

### 3. O painel é destino de link, nunca porta de entrada

O que fica, e por que cada um não cabe numa conversa:

| No painel | Por que não na conversa |
|---|---|
| Conectar a conta de anúncios | A janela é da Meta e exige navegador |
| Ver campanha e resultado | Tabela e gráfico não cabem em mensagem |
| Cobranças e histórico | Consulta a vários meses de uma vez |
| Criativos e posts do Instagram | Escolher imagem pede grade, não lista |
| Configurações do negócio | Formulário longo, editado de vez em quando |
| Aprender | Vídeo e progresso |

### 4. O que saiu junto

Removidos em 02/10/2026, porque o painel passou a ter um critério: serve para o agente apontar?

- **Projetos** (`/projetos`) — não tinha requisito no PRD. Nasceu durante a construção do front como "a biblioteca do que o negócio criou". Defendia-se por um caso: projeto sem anúncio, só criativo e post orgânico. O MVP não entrega post orgânico, então o caso não existe ainda.
- **Marketize Tools** — cinco telas de "em breve" para gerador de imagens, gerador de vídeos e análise de concorrentes. Premium, fases 2 e 3.

**Aprender fica**, por decisão do Marco: o ROADMAP a trata como ferramenta de ativação para quem se cadastra e não roda campanha.

### 5. O pagamento acontece na conversa, e o formato não é detalhe

A taxa de gestão é cobrada por PIX avulso (ADR-0009), e o código chega no WhatsApp. **Em três mensagens separadas, e a separação é o ponto:**

1. **O que está sendo cobrado e quanto** — valor, faixa aplicada, a qual negócio se refere.
2. **O código copia-e-cola, sozinho.** Sem saudação, sem explicação, sem emoji na mesma mensagem.
3. **O QR como imagem**, para quem vai pagar de outro aparelho.

A segunda é inegociável porque **tocar e segurar numa mensagem do WhatsApp copia a mensagem inteira**. Código misturado com texto faz a pessoa colar a frase toda no campo do banco, falhar, e não entender por quê. Esse público não vai selecionar trecho de texto com o dedo.

O resto do caminho não muda: pagamento confirmado por webhook server-side, e só então a campanha sobe. Continua valendo o invariante de que nenhum caminho vindo do cliente ativa campanha.

### 6. O agente entrega o link certo, já apontado

Quando falta alguma coisa, o agente não diz "entre no portal e procure". Ele manda o endereço exato do passo — conectar conta, escolher criativo, revisar o briefing. É por isso que `/configuracoes/negocio/criativos/instagram` virou rota própria no ADR-0012, e é o mesmo motivo que fez `SubNavegacao` preferir link a aba: **modal e estado local não têm endereço.**

Consequência de arquitetura: **toda tela que o agente precisa apontar tem de ser endereçável.** Fluxo que só existe dentro de um modal é fluxo que o agente não alcança.

## Consequências

### Positivas

- O repositório passa a se parecer com o produto. Quem abre entende o que a Marketize é.
- O risco maior do projeto é exercitado cedo: um agente que mexe em dinheiro do cliente. Descobrir problema na Fase 1 custa menos do que na Fase 9.
- O painel ganha um critério de escopo que ele não tinha, e que já cortou duas áreas.
- Valor ao cliente mais cedo: conversar com o agente é o produto, e não depende de dois painéis prontos.

### Negativas e riscos

**Risco 1 — A supervisão chega depois da automação.** O painel do gestor era a Fase 3 e agora vem perto do fim. Durante as fases do meio, acompanhar o que os agentes fizeram depende de log e de acesso ao banco, não de tela. Aceito, com uma condição: o `audit_log` já existe e é contrato desde a Fase 0 — o dado fica registrado mesmo sem tela que o mostre. **Se a operação crescer antes da Fase do painel, ela é antecipada.**

**Risco 2 — As telas construídas envelhecem antes de ligar.** Interface sobre fixtures que fica meses sem receber dado real tende a divergir do que o backend entrega. Contido porque as fixtures já têm tipos e eles são o contrato provisório; e porque o `packages/fixtures` declara no índice que será apagado.

**Risco 3 — O WhatsApp vira ponto único de falha.** Se a Meta suspender o número, o produto para. O painel atenua, mas não substitui. Vale ter o canal de suporte por fora e monitorar a saúde do WABA desde a primeira fase.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Manter a ordem original | Constrói o apoio antes do produto, e adia a descoberta do risco real para a Fase 9 |
| Construir WhatsApp e painéis em paralelo | Duas frentes com uma pessoa é uma frente pela metade, duas vezes |
| Jogar fora as telas e recomeçar WhatsApp-first | 43 mil linhas revisadas e testadas, incluindo contraste calculado por código. O que elas precisam é de dado, não de redesenho |
| Tratar o painel como produto e o WhatsApp como canal de aviso | É o que o PRD dizia na prática, e é o que produziu a inversão |
