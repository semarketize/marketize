# Marketize

Agência de marketing operada por agentes de IA para negócio físico local (restaurante, clínica, loja, barbearia). Monetiza por **taxa de gestão** sobre o investimento em mídia do cliente, sem taxa de adesão.

Duas superfícies: **`app.semarketize.com`** (cliente — cadastro grátis, visualização, solicitações) e **`gestor.semarketize.com`** (operação — supervisão, aprovação, acesso a todas as contas).

**O produto é o agente no WhatsApp** (ADR-0013). As duas interfaces web são apoio, alcançadas por link que o agente manda — nunca porta de entrada.

**Estágio (11/10/2026): fundação no ar, o agente existe, e a campanha na Meta está construída — à espera do teste com conta real.**

O monorepo roda na Hostinger: app cliente, gestor e worker, sobre Postgres real com RLS. Já existem a identidade pelo número, o cadastro por link, a sessão, o webhook do WhatsApp e o PIX pelo Asaas — este em andaime, sem mover dinheiro, enquanto não houver credencial. **O agente de conversa e o Estrategista existem em `packages/agents`** (`docs/AI-SPEC-agente.md`) e ligam com `OPENROUTER_API_KEY` — só o OpenRouter, sem a Anthropic direto desde 12/10/2026; sem a chave, o WhatsApp responde com frases fixas. **A campanha na Meta pela conversa está construída** (ADR-0020, registro de construção): conectar no portal, proposta conferida pelo código, SIM que sobe — testada com a Meta simulada; falta o teste contra uma conta real e a cobrança da taxa (B11). Entrar e cadastrar pelo site usam código de seis números pelo modelo aprovado (ADR-0021). Boa parte das telas ainda lê `packages/fixtures` (ver `tasks/todo.md`).

A ordem de construção foi deliberadamente invertida em relação ao ROADMAP: a interface inteira primeiro, para ser revisada e aprovada, e só depois a origem dos dados. Quando o backend chegar, o que muda é de onde o dado vem — os componentes já estão certos.

**O ROADMAP foi reordenado em 02/10/2026** (versão 2.0): o WhatsApp saiu da Fase 9 e virou a Fase 1; os painéis desceram para as Fases 8 e 9, onde o trabalho é ligar dado real no que já está desenhado. Documentos anteriores a essa data usam a numeração antiga, e a tabela no topo do ROADMAP traduz.

---

## Onde procurar o quê

Não leia todos os docs por padrão. Abra o que a tarefa exige.

| Pergunta | Arquivo |
|---|---|
| O que o produto faz, para quem, requisitos RF/RNF | `docs/PRD.md` |
| Decomposição em módulos, contratos, estratégia de teste | `docs/SPEC.md` |
| Ordem de construção, critérios de aceite por fase | `docs/ROADMAP.md` |
| O que fazer agora | `tasks/todo.md` |
| Cores, tipografia, componentes, regras de interface | `docs/design-system.md` |
| Telas, menus, sequência de uso, estados de página | `docs/fluxo-e-navegacao.md` |
| **Por que** uma decisão foi tomada | `docs/adr/` |
| Quem decide e quem executa cada ação | `docs/adr/0010-autonomia-em-tres-niveis.md` |
| Modelo de negócio, faixas de fee, projeções | `docs/marketize-modelo-de-negocio.md` |
| Referência visual renderizada | `docs/design-system-reference.html` |
| Vitrine viva dos componentes | `/estilo` no app cliente, em desenvolvimento |
| O cálculo da taxa, com os testes de borda | `packages/core/src/taxa/` |
| O agente de IA: o que pode errar, custo, avaliação | `docs/AI-SPEC-agente.md` |
| **O que só o Marco faz** (painéis, chaves), passo a passo | `docs/guia-passo-a-passo.md` |
| O plano do beta, dia a dia | `tasks/todo.md`, seção "Beta em 9 dias" |

**Antes de propor arquitetura, verifique se já existe ADR sobre o assunto.** Re-derivar uma decisão fechada é o desperdício mais caro aqui.

---

## Decisões travadas

Não contrarie nenhuma em silêncio. Se achar que uma está errada, diga — mas explicitamente.

**Infra e stack** (ADR-0001)
TypeScript strict · Next.js 15 App Router · monorepo pnpm + Turborepo · PostgreSQL no Supabase · Drizzle ORM · Tailwind + shadcn/ui.
Os três apps — cliente, gestor e worker — rodam na **Hostinger Business**, como apps Node.js. O ADR-0001 previa os dois apps web na Cloudflare Workers via OpenNext; isso não chegou a ser feito, e a emenda de 12/10/2026 no mesmo ADR registra a troca — inclusive que o WAF da Cloudflare **não está** na frente do gestor. Vercel foi descartado.

**Postgres, não MongoDB** (ADR-0001) — a RLS impõe isolamento no motor do banco. Mongo não tem equivalente.

**Arquitetura** (ADR-0002)
Dois apps Next.js separados no monorepo, com builds independentes. O bundle do cliente nunca contém código, rota ou query administrativa.

**Agentes** (ADR-0004)
Modelos pelo **OpenRouter, um por tarefa** (ADR-0019, 11/10/2026): conversa no `anthropic/claude-haiku-5.5`, Estrategista e Gestor de Mídia no `anthropic/claude-opus-5.5`, cada um trocável por variável depois de passar na avaliação. Toda chamada exige saída estruturada e fornecedor que não guarda dado (`data_collection: 'deny'`). **Não são loop agêntico:** o Estrategista é chamada única com saída estruturada; o Gestor de Mídia é tool runner com **ferramentas somente-leitura**. O agente emite *intenção*; quem executa é o nosso código, depois do motor de autonomia.

**Autonomia** (ADR-0010)
**Três níveis: quem decide não é quem executa.** (1) o *agente* decide dentro do envelope do ADR-0006; (2) o *cliente* decide e o agente executa na hora, sem operador; (3) o que sobra é **exceção** e vai para a fila. A `/` do gestor é supervisão, não despacho.

> **O pedido do cliente conta como aprovação humana.** É o que destrava `trocar_criativo` e `alterar_publico` sem enfraquecer nada: por iniciativa do *agente* as duas seguem bloqueadas. A condição inegociável é que **texto livre nunca vira escrita direto** — o agente devolve o diff, com o estado anterior ao lado, e o cliente confirma.

**Ads** (ADR-0003, emendado pelos ADR-0006, ADR-0011 e ADR-0012)
**O MVP fecha em Meta** (ADR-0011) — Google Ads é a primeira plataforma pós-lançamento, e a interface comum de `packages/ads` fica de pé para recebê-lo. Meta já liberada para contas de terceiros. Ordem obrigatória: leitura → taxa → escrita.

**Criativo** (ADR-0012)
**Três origens, uma galeria:** upload pelo portal, **publicação existente do Instagram** e imagem enviada pelo WhatsApp. Publicação existente usa `source_instagram_media_id` — sem re-upload, e o anúncio herda curtidas e comentários do post. O creative exige `instagram_user_id` **e** `page_id` juntos, o que cria o **quinto estado de onboarding**: Instagram business sem Página do Facebook. Criativo é armazenado em Supabase Storage. Legenda e título gerados são **sugestão**, nunca escrita direta.

> **A ausência de Página se descobre em `/ativar/conectar`, nunca depois do pagamento.** Sem isso o cliente conecta, aprova, paga a taxa e só então a campanha não sobe — o problema é a ordem da descoberta, não a exigência da Meta.

**Identidade e cadastro** (ADR-0014)
**Quem falou é `contatos`; quem se cadastrou é `users`.** A separação é o que permite `users` nunca existir pela metade: nome, e-mail e documento são obrigatórios lá, e **um `users` existir já é o cadastro completo** — não há estado intermediário para esquecer num `where`. `concluirCadastro` liga os dois numa transação só.

**No WhatsApp o número é a identidade**, verificada pela Meta — nome e telefone chegam de graça no webhook. **A conversa é livre; o cadastro é exigido para agir** (briefing, plano, campanha). O cadastro vem por link pré-preenchido e coleta o que o Asaas exige: nome, e-mail, telefone, empresa, **CPF obrigatório e CNPJ opcional**. O portal entra por **link mágico ou código de seis dígitos** (ADR-0015) — os dois na **mesma linha** de `links_magicos`, com um prazo de 15 minutos, e usar um queima o outro. O código existe para quem está no computador com o WhatsApp no celular, caso que o link não resolve. A sessão vale 30 dias, **renova em middleware** ao passar da metade, e **não tem teto absoluto** — por isso ação sensível pedir link novo deixou de ser conforto e virou a única contenção. Sem senha no app do cliente; o gestor mantém e-mail e senha.

> **Um usuário pode ter vários negócios**, e isso cria um passo de escolha de conta — que é exatamente onde campanha sobe na conta errada. O agente **nomeia o negócio** em toda ação com dinheiro: nunca "confirma?", sempre "confirma subir R$ 500 na Padaria Souza?".

**Pagamento** (Q1, decidido em 24/09/2026)
**Asaas** é o gateway, para PIX e cartão avulsos da taxa de gestão. O ADR-0009 derrubou a exigência de tokenização e recorrência — cobrança avulsa basta. O meio de pagamento da **assinatura premium** segue em aberto (Asaas ou Hotmart), e entra junto com a Q7.

**Taxa de gestão** (ADR-0009)
**Pré-paga sobre a verba declarada**, cobrada integralmente antes de a campanha subir — cartão ou PIX avulso, sem recorrência. O declarado vira **teto gravado na plataforma e lido de volta**, e é isso que o torna verificado por API. Faixa pelo **acumulado do ciclo** (mês calendário), nunca pela campanha; cruzar degrau vale retroativamente e o excesso vira **verba sem taxa**, válida 90 dias. Cálculo em `packages/core/src/taxa/`, em centavos inteiros.

> **A faixa nunca piora dentro do ciclo, e a verba sem taxa entra antes de qualquer cobrança.** As duas sustentam a promessa de o cliente nunca se sentir penalizado — quebrar qualquer uma quebra o modelo, não um detalhe.

**O portal do cliente é uma página** (ADR-0016)
**Sem barra lateral, sem barra de topo.** A `/` é um painel único — saudação, métricas com filtro, acessos rápidos, novidades — e as rotas internas continuam existindo, ancoradas só pela própria migalha. É o ADR-0013 aplicado à forma: quem chega por link do agente não veio navegar. **O gestor mantém a sidebar**; lá o uso é diário.

> Com a moldura fora, o nome do negócio **migra para o ponto da decisão** — `/plano/midia`, `/ativar/pagamento` e o passo final de criar campanha. Nome em moldura fixa é o que o olho ignora; nome dentro do botão de confirmação, não.

**Design** (ADR-0005)
Azul `#2727FA` · Geist como família única, sem monoespaçada · tema claro apenas na v1.

> **Azul é a cor de ação, não preto.** A referência visual do projeto (Zeely) usa botão preto — aqui o botão primário é `signal-600` `#2727FA`. Esse é o erro mais provável de cometer sem contexto.

**Camada visual** (ADR-0008)
Ícones Lucide com traço 1.5, importados **só** do conjunto curado em `@marketize/ui/icones` — nunca de `lucide-react` direto. Quatro proporções de mídia nomeadas. Grade por `minmax`, sem segundo breakpoint. Composição em três níveis: `CabecalhoDePagina` → `SecaoDePagina` → `Card`.

> Da referência copiamos densidade, mídia e composição. **Não a paleta.**

---

## Invariantes

Violar qualquer um destes quebra o produto, o CI ou a conformidade.

**Segurança e dados**
- Tabela com `account_id` sem política de RLS **quebra o CI** (`pnpm db:check-rls`)
- `service_role` nunca chega ao browser — uso exclusivamente server-side
- Todo acesso de operador a dado de cliente grava em `audit_log`
- Conexão ao banco sempre via pooler em modo transaction, nunca direto na 5432

**Dinheiro**
- Campanha só transiciona para `ativa` por webhook server-side; nenhum caminho vindo do cliente
- Taxa nunca calculada a partir de valor informado pelo cliente — sempre verificada por API. Com o ADR-0009 isso quer dizer: **campanha não sobe sem o teto de gasto gravado na plataforma e lido de volta**
- Faixa sempre pelo acumulado do ciclo, nunca pela campanha isolada
- Verba sem taxa é consumida **antes** de qualquer cobrança nova
- **O incentivo de faixa só aparece quando o total devido no ciclo diminui.** Abaixo do ponto de virada de um degrau, investir mais custa mais — sugerir ali é empurrar despesa que rende a nós. A regra mora em `incentivoDeFaixa`, numa função só
- Todo webhook é idempotente
- **O PIX vai em três mensagens separadas**, e o código copia-e-cola vai **sozinho** na dele: tocar e segurar no WhatsApp copia a mensagem inteira, e código misturado com texto faz a pessoa colar a frase toda no banco

**Identidade**
- A conta vem do **número**, nunca da conversa. O modelo não escolhe conta nem a recebe como parâmetro
- `comContexto()` é o **único** caminho para dado de cliente; as políticas leem `current_account_id()` dos claims, nunca de coluna passada pela aplicação
- O papel de conexão é `noinherit` sem grant próprio: esquecer o contexto dá *permission denied*, nunca a tabela inteira
- O webhook roda como `sistema` **só para resolver de quem é o número**, e troca para `cliente` antes de qualquer outra coisa. É a única janela de papel amplo, e ela grava em `audit_log`
- Link mágico é credencial: uso único, 15 minutos, só o resumo no banco, queimado na troca por sessão. Ele aponta para o **contato**, não para o usuário — o primeiro link que existe é o de cadastro
- **O código de seis dígitos tem 20 bits, e seis guardas no lugar da entropia** (ADR-0015 §3): cerco ao pedido por cookie, cinco tentativas contadas **no banco** com `update … returning`, comparação em tempo constante, queima compartilhada com o link, reenvio que invalida o código anterior, e cookie também para número sem conta. Tirar o cerco é 1 em 200 de entrar na conta de alguém qualquer; contar tentativas em memória é não contar; e reenvio que não invalida transforma cinco tentativas em quantas a pessoa quiser
- **Número sem conta recebe cookie de pedido igual**, apontando para uma linha que não existe. Sem isso, o cookie vira o conferidor de quem é cliente da Marketize e todo o cuidado da resposta uniforme cai no primeiro `document.cookie`
- **O app do cliente fala com o banco por `app/_dados/` e só por lá.** Cada módulo de lá importa `server-only`, que **quebra o build** se for alcançado por componente de cliente; a regra de lint é a segunda camada
- **A tela de entrada devolve sempre a mesma resposta**, exista a conta ou não — inclusive quando o envio falha. Status diferente para quem tem conta é enumeração, e foi assim que o vazamento apareceu na verificação

**Agentes e Ads**
- `alterar_publico` e `trocar_criativo` **por iniciativa do agente** nunca são automáticos no MVP, mesmo com política adulterada. Com `origem: 'cliente'` executam na hora (ADR-0010) — o motor recebe a origem como parâmetro, e é ela que separa os dois casos
- **Pedido em texto livre nunca vira escrita direto.** O agente devolve o diff com o estado anterior ao lado, e só a confirmação do cliente executa
- Toda execução do nível 2 é desfazível por uma janela, e quando a plataforma não aceitar reverter a tela diz isso **antes** de confirmar
- `criar_campanha` automático (ADR-0006, com default invertido pelo ADR-0010) só executa dentro do envelope: ≤20% da verba por campanha, ≤40% acumulado no mês, ≤2/semana, prazo máximo de 14 dias, criativo aprovado exigido
- A conta nasce com criação automática **ligada**, e o operador pode desligar. Se a Fase 8 fechar sem o eval e o histórico de dry-runs do ADR-0006 §9, o default volta a ser desligado
- Varredura completa na API de Ads é proibida — só ingestão incremental por watermark
- Teto de gasto verificado **antes** da chamada de escrita, não depois
- Anúncio por publicação existente envia `instagram_user_id` e `page_id` **juntos**; `instagram_actor_id` está morto desde 09/09/2025
- Link de post colado na conversa só vale se casar com o `permalink` da listagem **da própria conta** — é o que recusa link de terceiro por construção

**Interface**
- Card não tem sombra; sombra só onde há altura real (dropdown, modal, toast)
- Nenhum rótulo em caixa-alta
- Cor nunca transmite estado sozinha — sempre acompanhada de forma ou texto
- **Ícone nunca carrega significado sozinho** — item de menu é ícone *mais* rótulo; botão só-ícone exige `aria-label`
- **Nenhuma tela do app cliente tem moldura de navegação** (ADR-0016). Acrescentar barra lateral ou de topo ali é reabrir uma decisão, não resolver uma falta de navegação
- Contraste é calculado por código, nunca estimado, e **contra toda superfície onde o elemento pousa** — validar contra branco só foi o que causou as duas falhas já registradas
- Miniatura reserva o espaço antes de a imagem chegar; a superfície de espera nunca recebe texto
- Componente sem estado de carregamento, vazio e erro não está pronto
- `packages/fixtures` é andaime: nenhum código de produção importa de lá

---

## Convenções

- **Idioma:** domínio e interface em pt-BR; nomes técnicos de API em inglês
- **Fluxo:** GSD por fase — `discuss → spec → plan → execute → code-review → secure → verify`
- **Commits atômicos.** `gsd-secure-phase` é gate obrigatório nas fases 0, 3, 7 e 8
- Dinheiro em `numeric(14,2)`, nunca float. Números em `tabular-nums`, sempre com `R$` e duas casas

---

## Pendências abertas

| # | O quê | Prazo |
|---|---|---|
| — | **Base legal e retenção para a listagem de mídia do Instagram** (RNF-07, RNF-09) — ler o conteúdo orgânico do cliente é tratamento novo | Antes da Fase 6 |
| Q7 | **Destino do upsell premium no MVP** — o agente oferece criativo premium, mas a assinatura está fora do escopo. Inclui o meio de pagamento da assinatura: Asaas ou Hotmart | Antes da Fase 5 |
| — | Ícone da logo está em `#2153DD`, divergente do sistema (`#2727FA`). Precisa ser regerado | Antes do primeiro deploy |
| — | Confirmar que Geist carrega em produção; há fallback declarado para a pilha de sistema | Fase 0 |

Detalhe de Q7 em `docs/PRD.md` seção 11. **Q6 resolvida em 24/09/2026** pelo ADR-0009.
