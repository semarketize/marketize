# ADR-0011 — Google Ads fora do MVP

**Status:** Aceito · **Data:** 01/10/2026
**Emenda:** [ADR-0003](0003-integracao-ads.md) §1 e §7 · [ADR-0001](0001-infra-e-hospedagem.md), seção "Por que Hostinger Business para os workers"

## Contexto

O MND (seção 4) descreve a plataforma rodando "Google Ads, Meta Ads e outras". O PRD e o ROADMAP traduziram isso em duas integrações dentro do MVP: a Fase 6 pedia OAuth das duas plataformas, a Fase 8 pedia escrita nas duas, e o ADR-0003 §7 fechou o escopo em "Meta e Google".

Estado em 01/10/2026, quase um mês depois do ADR-0003:

- **Meta:** negócio verificado, app publicado, acesso a contas de terceiros liberado. Pronta desde 03/09/2026.
- **Google Ads:** o developer token **nunca foi solicitado**. A T0.1 está aberta desde o primeiro dia da Fase 0, justamente por ser fila de aprovação e não engenharia.

Ou seja: a assimetria que o ADR-0003 previu como risco se confirmou, só que pela ponta de cá. Não foi o Google que atrasou — foi a tarefa que não começou, porque o produto nunca precisou dela para andar.

## Decisão

### 1. O MVP fecha em Meta Ads

Google Ads passa a ser a **primeira plataforma pós-MVP**, não um requisito de lançamento. O ADR-0003 §7 ("Escopo fechado em Meta e Google") fica valendo como "fechado em Meta"; TikTok e Mercado Livre seguem fora, como já estavam.

A razão é de sequência, não de mérito. O público-alvo do produto — dono de negócio físico local com Instagram e baixa maturidade digital — chega pela Meta. O cliente que o MND descreve tem perfil no Instagram em 99% dos casos e conta no Google Ads em quase nenhum. Construir a segunda integração antes de a primeira provar o modelo é ampliar superfície antes de provar valor, que é exatamente o argumento com que o próprio ADR-0003 deixou TikTok de fora.

### 2. A interface comum de `packages/ads` permanece

O ADR-0003 §3 estabeleceu `packages/ads` com interface única e um adapter por plataforma. **A interface fica, mesmo com um único adapter.**

Parece abstração sem uso, e não é: ela é a razão de `agents-core` nunca conhecer a plataforma, e é o que permitirá o Google entrar depois sem tocar em agente nenhum. O custo de mantê-la com um implementador é um arquivo de tipos; o custo de removê-la agora e reintroduzi-la depois é reescrever a fronteira com o `agents-core` já construído em cima dela.

### 3. T0.1 deixa de bloquear, e deixa de ser urgente

Solicitar o developer token continua valendo a pena fazer cedo — é fila, e fila não encurta esperando. Mas deixa de ser tarefa de calendário do dia 1 da Fase 0, porque nada mais depende dela dentro do MVP. Fica registrada como preparação da primeira fase pós-lançamento.

### 4. Os workers de agente voltam a ser candidatos à Cloudflare

O ADR-0001 colocou os workers de agente na Hostinger Business por um motivo nomeado: *"o cliente Node do Google Ads usa gRPC, e a orquestração dos agentes pede processos longos."*

Com o Google fora, as duas metades dessa frase caem:

- **O gRPC some do MVP.** É o motivo principal, e ele desaparece inteiro.
- **"Processos longos" não descreve estes agentes.** O ADR-0004 estabelece que eles **não são loop agêntico**: o Estrategista é chamada única com saída estruturada, e o Gestor de Mídia é tool runner com ferramentas somente-leitura. O que demora numa chamada dessas é esperar a resposta da API da Anthropic, e **espera de rede não conta como tempo de CPU** nos Workers. No plano pago o limite de CPU é de 30s por padrão, elevável a 5 minutos.

**Decisão: avaliar a consolidação na Cloudflare na Fase 4**, quando o primeiro agente for construído e houver medição real em vez de estimativa. Até lá o ADR-0001 fica com esta ressalva anexada, não revogado.

O que a consolidação resolveria, se confirmada: o Risco 1 do ADR-0001 (hospedagem compartilhada derrubando processo longo) deixa de existir, e some um alvo de deploy e um runtime da operação.

**O que ela não resolve: custo.** A conta somada hoje é US$25 (Supabase) + US$5 (Cloudflare) ≈ **US$30/mês, ~R$170**, e a Hostinger Business entra como R$0 marginal porque já está paga por outro motivo. Consolidar não economiza um real. O ganho é de superfície operacional, e apresentá-lo como economia seria falso.

## Consequências

### Positivas

- A Fase 6 perde o OAuth do Google e a Fase 8 perde o segundo adapter — menos superfície nas duas fases mais arriscadas do projeto, que são justamente as que têm `gsd-secure-phase` como gate.
- O MVP deixa de depender de uma fila de aprovação de terceiro que nunca entrou na fila.
- A auditoria de escopo de token (T0.2) fica mais barata: uma plataforma, não duas.

### Negativas e riscos

**Risco 1 — Cliente que já anuncia no Google fica sem resposta.** O produto dirá "ainda não" a quem perguntar. Aceito: o perfil descrito no MND raramente tem conta Google Ads, e a alternativa é atrasar o lançamento por um público que não é o do MVP.

**Risco 2 — A interface comum fica sem segundo implementador por meses.** Abstração validada por um caso só costuma estar errada no segundo. Atenuação: a interface já nasceu desenhada contra as duas plataformas, no ADR-0003, quando as duas estavam em escopo — o desenho é anterior ao corte, não posterior a ele.

**Risco 3 — A emenda ao ADR-0001 fica em aberto até a Fase 4.** Decidir hospedagem com medição é melhor que decidir com estimativa, mas significa carregar a questão aberta por quatro fases. Contido por não ser bloqueante: nada da Fase 0 à 3 roda em worker de agente.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Manter Google no MVP | Depende de fila de aprovação não iniciada, para um público que majoritariamente não tem conta Google Ads |
| Remover a interface comum de `packages/ads` junto com o Google | Economiza um arquivo de tipos e cobra a reescrita da fronteira com `agents-core` quando o Google voltar |
| Migrar os workers para a Cloudflare agora | Decide com estimativa o que a Fase 4 decide com medição. Nada força a escolha antes disso |
| Trocar Google por TikTok no MVP | Mesma objeção do ADR-0003: ampliar superfície antes de provar a primeira integração |
