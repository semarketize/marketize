# Tasks — Fase 0 (Fundação)

Ordenadas por dependência. Nenhuma task depende de algo posterior a ela.

---

## Calendário (dia 1, em paralelo ao código)

- [~] **T0.1 — ~~Solicitar developer token do Google Ads~~** *(adiada para pós-MVP)*
  - **Reclassificada em 01/10/2026 pelo ADR-0011.** O Google saiu do MVP; nada do lançamento depende desta fila
  - Continua valendo solicitar cedo quando a fase pós-MVP abrir — fila não encurta esperando
  - Deixou de ser a primeira task da fase

- [ ] **T0.2 — Auditar escopo real dos tokens Meta** *(agora a primeira task da fase)*
  - Aceite: documentado o que o app Meta atual permite de fato sobre contas de **terceiros**, não sobre as próprias
  - Verificar: chamada real de leitura contra uma conta de cliente, resultado registrado
  - Alimenta o dimensionamento das Fases 7 e 8
  - **Acrescentado em 01/10/2026 (ADR-0012):** confirmar na prática o acesso a `instagram_basic` e à listagem de mídia (`GET /{ig-user-id}/media`). O RF-53 depende disso e ninguém verificou ainda — e é a chamada que sustenta as duas formas de escolher publicação existente

---

## Scaffold

- [x] **T0.3 — Monorepo**
  - Aceite: pnpm workspaces + Turborepo; TypeScript strict; ESLint e Prettier; `pnpm build` verde num scaffold vazio
  - Verificar: `pnpm install && pnpm build && pnpm lint`
  - Arquivos: `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`
  - **Evidência (09/09/2026):** `ebf3c7d`. `pnpm install`, `pnpm lint`, `pnpm format:check` e `pnpm typecheck` verdes. ESLint barra import de `@supabase/*` fora do adapter. Ressalva: `pnpm build` não tem alvo nenhum ainda — nenhum package define script `build`, porque nenhum produz artefato. Passa a valer com o primeiro app (T0.12).

- [x] **T0.4 — CI base**
  - Aceite: pipeline roda install, typecheck, lint e test em cada push
  - Verificar: PR de teste com erro de tipo é barrado
  - Arquivos: `.github/workflows/ci.yml`
  - **Evidência (09/09/2026):** `e27d2cd`. `.github/workflows/ci.yml` com dois jobs; job `banco` sobe Postgres 17 real como service. Ainda **não executado no GitHub** — falta o primeiro push.

---

## Banco e isolamento

- [x] **T0.5 — Projeto Supabase e conexão via pooler**
  - Aceite: `packages/db` conecta em modo transaction; string de conexão direta na 5432 não existe no código
  - Verificar: grep no CI falha se a porta direta aparecer
  - Arquivos: `packages/db/src/client.ts`, `.env.example`, CI
  - **Evidência (09/09/2026):** `3676b33`. `packages/db/src/config.ts` recusa a porta 5432 em runtime fora de teste; `scripts/check-conexao-direta.mjs` barra no repositório. Check provocado: arquivo com a string → exit 1 com caminho e linha; removido → exit 0. Pegou de verdade o `.env.example` em `b2cb911`.

- [x] **T0.6 — Schema base com Drizzle**
  - Aceite: tabelas `accounts`, `users`, `audit_log`; `uuid` como PK, `timestamptz`, índice em `account_id`
  - Verificar: `pnpm db:migrate` aplica em banco limpo sem erro
  - Arquivos: `packages/db/src/schema/*.ts`, `packages/db/migrations/`
  - **Mesmo commit que T0.7** — tabela com `account_id` não nasce sem política
  - **Evidência (09/09/2026):** `3676b33`. `accounts`, `users`, `audit_log`; uuid como PK, timestamptz, índice em `account_id`. `test/migrate.test.ts` (2 testes) prova aplicação em banco limpo, idempotência e recusa de migration editada.

- [x] **T0.7 — Políticas de RLS**
  - Aceite: RLS habilitada em toda tabela com `account_id`; helper `current_account_id()` derivando do JWT; papel administrativo com política própria, sem bypass silencioso
  - Verificar: teste de integração autentica como conta A e não enxerga dado da conta B
  - Arquivos: `packages/db/migrations/`, `packages/db/src/policies/`
  - **Evidência (09/09/2026):** `3676b33`. Mesmo commit que T0.6. Papéis `marketize_cliente`, `marketize_operador`, `marketize_sistema` e `marketize_app` (noinherit, zero grants). `force row level security` em toda tabela. Operador lê por política nomeada, nunca BYPASSRLS.

- [x] **T0.8 — `db:check-rls` no CI**
  - Aceite: o comando falha se existir tabela com `account_id` sem política
  - Verificar: **provocar a falha** — criar tabela sem política num branch e provar que o CI quebra. Um check que nunca falhou não está verificado
  - Arquivos: `packages/db/scripts/check-rls.ts`, CI
  - **Evidência (09/09/2026):** `3676b33`. `test/check-rls.test.ts` (5 testes) **provoca a falha nas quatro formas** de quebrar: sem RLS, sem política, sem `force`, e tabela sem isenção declarada. Automatizado em vez de experimento manual — vale em todo commit futuro, não uma vez.

- [x] **T0.9 — Testes de isolamento com Postgres efêmero**
  - Aceite: suíte que sobe Postgres, aplica migrations e prova isolamento entre contas
  - Verificar: `pnpm test` roda a suíte em CI limpo
  - Arquivos: `packages/db/test/isolation.test.ts`, config do Vitest
  - **Evidência (09/09/2026):** `3676b33`. `test/isolamento.test.ts` (12 testes) contra Postgres 17 real via embedded-postgres. Conta A não lê nem altera dado da B; operador lê todas mas não escreve; cliente não lê `audit_log`; `set role` esquecido dá permission denied. Asserções sobre SQLSTATE, não sobre texto de mensagem.

- [x] **T0.10 — Contrato de auditoria**
  - Aceite: `audit(actor, action, target, metadata)` implementado e gravando em `audit_log`
  - Verificar: teste prova que leitura administrativa de conta de cliente gera registro
  - Arquivos: `packages/core/src/audit/`
  - **Evidência (09/09/2026):** `e9805ad`. Contrato em `packages/core/src/audit/`, implementação em `packages/db`. Leitura de operador e registro na **mesma transação** — `test/auditoria.test.ts` (5 testes) prova inclusive que a leitura volta atrás se a auditoria falhar. Achou e corrigiu FK indevida em `audit_log.account_id`.

---

## Autenticação

- [x] **T0.11 — Port de auth**
  - Aceite: interface em `packages/auth`; **nenhum app importa SDK de fornecedor**
  - **Correção (03/10/2026):** o aceite original falava em "adapter Supabase por trás". Com entrada por link mágico (ADR-0014), o fornecedor somos nós — a sessão é um selo assinado com HMAC. O port continua valendo, e é ele que mantém o resto do código sem saber disso.
  - **Evidência (03/10/2026):** `a6d149d`. `packages/auth` com port e adapter, 14 testes. O corpo do selo é legível de propósito; a assinatura impede **mudar** o `accountId`, e trocá-lo invalida o selo — testado. Regra de lint e `server-only` barram o banco fora de `app/_dados/`, as duas provocadas.

- [x] **T0.12 — Cadastro e login do cliente**
  - Aceite: cadastro funcionando; sessão emitindo claims com `account_id`
  - **Correção (03/10/2026):** o aceite pedia "verificação de e-mail", que era do cadastro com senha. Sem senha não há o que verificar: a prova de identidade é o link mágico, que só chega no WhatsApp daquele número.
  - **Evidência (03/10/2026):** `a6d149d` e `88e9fb6`. Cadastro em quiz de quatro passos; o link entra, cria sessão e redireciona. Verificado no navegador contra Postgres real: sem cookie vai para a entrada, cookie forjado cai em "sessão expirou", sair mata a sessão.

- [ ] **T0.13 — Login do operador, separado**
  - Aceite: fluxo próprio no app gestor, com papel `operador` ou `admin`
  - Verificar: E2E de login de operador
  - Arquivos: `apps/gestor/app/(auth)/`

- [ ] **T0.14 — Provar a separação de superfícies**
  - Aceite: credencial de cliente **não** autentica no gestor, e credencial de operador não ganha dados de cliente sem passar por auditoria
  - Verificar: teste que tenta o cruzamento e espera recusa
  - Arquivos: `e2e/separacao-de-superficies.spec.ts`
  - Este teste é o que impede a fronteira de erodir depois

---

## Apps e deploy

- [~] **T0.15 — Base do design system** *(parcial)*
  - Aceite: `packages/ui` com tokens, config Tailwind compartilhada e 3 componentes base; **tema claro apenas**
  - Verificar: os dois apps renderizam os componentes
  - Arquivos: `packages/ui/`
  - **Correção (09/09/2026):** o texto original pedia "tema claro e escuro". O ADR-0005 é posterior e define **tema claro apenas na v1** — a moldura escura do gestor é marcação de contexto, não um tema. O ADR prevalece.
  - **Feito:** tokens em `packages/ui/src/tokens.ts` e contraste calculado em `src/contraste.ts`, com 26 testes verificando cada token contra cada superfície e conferindo os números escritos em `docs/design-system.md` (`80dbe90`).
  - **Achado:** `line-strong` reprovava a WCAG 1.4.11 em toda superfície que não fosse branco puro, inclusive no fundo do app. Corrigido para `#7C838E`; `docs/design-system.md` e ADR-0005 emendados.
  - **Feito (10/09/2026):** config via `@theme` em `tokens.css` (Tailwind v4 é CSS-first, não há `tailwind.config`), e não 3 mas 25 componentes, com 137 testes. Os dois apps renderizam.
  - **Camada visual acrescentada (ADR-0008):** o design system não especificava ícones, mídia nem densidade — três vãos reais. Fechados com tokens (`icone`, `midia`, `grade`, `densidade`), 12 componentes novos e as seções §1.9 a §1.11 do `docs/design-system.md`.
  - **Achado 2:** `muted` sobre `signal-50` dá 4,38:1 e reprova a 1.4.3 — a superfície de conteúdo de IA não aceita texto secundário. Registrado como asserção invertida em `contraste.test.ts`; a cor não mudou.
  - **Achado 3:** adotar `tailwind-merge` sem configuração resolvia `text-corpo text-muted` para `text-muted`, apagando o tamanho da fonte em silêncio. A config agora deriva dos tokens, e `cn.test.ts` prende o comportamento.
  - **Achado 4:** a superfície de espera da miniatura era `mist`, igual ao fundo do app — a caixa existia e não se via. Corrigida para `line`, achada na revisão da vitrine.
  - **Feito (12/09/2026):** `/entrar` remodelada em duas colunas acima de 860px, com login por Google. Produziu quatro peças de sistema, não só uma tela: token `midia.veu`, utilitário `veu-de-midia`, componente `CampoDeSenha` e um encaixe `acessorio` no `Campo`. 166 testes no pacote.
  - **Achado 5:** a marca branca sobre foto de cliente não tem contraste calculável — é o caso que o §1.10 declarava impossível de verificar. Resolvido limitando em vez de estimar: um véu opaco corta a dependência da imagem, e o pior caso passa a ser o de uma foto branca inteira. O primeiro valor testado (65%) passava na faixa cheia com 6,29:1 e **reprovava** no trecho em rampa do gradiente, com 4,41:1. O teste foi escrito antes de o número ser escolhido e foi ele que escolheu: 70%, que dá 7,57:1 e 5,17:1.
  - **Falta:** as 17 telas existentes elevadas ao padrão novo (aguarda revisão da vitrine em `/estilo`).
  - **Falta:** `CampoDeSenha` aplicado em `/criar-conta` e no login do gestor. Uma linha em cada, e no cadastro vale mais que em `/entrar` — quem está **inventando** uma senha erra mais que quem digita a de sempre.

- [ ] **T0.16 — Deploy na Cloudflare**
  - Aceite: os dois apps no ar via OpenNext, em `app.semarketize.com` e `gestor.semarketize.com`, com TLS e **builds separados**
  - Verificar: os dois domínios respondendo em produção
  - Arquivos: `apps/*/wrangler.toml`, `apps/*/open-next.config.ts`, DNS

- [ ] **T0.17 — Verificação de bundle**
  - Aceite: CI falha se rota ou query administrativa aparecer no bundle do cliente; tamanho do Worker medido e reportado
  - Verificar: provocar a falha adicionando um import administrativo no app cliente
  - Arquivos: `scripts/check-bundle.ts`, CI
  - **Já em pé (04/10/2026):** as duas camadas de fronteira, nos dois apps. `server-only` em todo módulo de `app/_dados/` quebra o **build** se um componente de cliente alcançar um deles, e a regra de lint barra `@marketize/db` e `@marketize/fixtures` fora daquela pasta. Provocadas: no gestor o build falhou com "You're importing a component that needs server-only"; o lint acusou nos dois apps; e dentro de `/estilo` (a exceção da vitrine) o fixture passa mas o banco continua barrado.
  - **Medido, não só estruturado:** o curso em rascunho do catálogo não aparece em nenhum chunk do app cliente, e o chunk de layout — onde ele vazava quando `Menu.tsx` importava fixtures — tem 9,5 kB sem dado de fixture.
  - **Falta para fechar:** o script em CI (hoje a prova é manual) e a medição do tamanho do Worker.

- [ ] **T0.18 — Alertas de saturação**
  - Aceite: alerta de Disk IO e de contagem de conexões configurado no Supabase, com destino definido
  - Verificar: disparar o alerta de teste e confirmar recebimento
  - Este é o sistema de alerta antecipado do risco de saturação registrado no ADR-0001

---

## Interface do cliente

Abertas pela remodelagem de `/entrar` (12/09/2026). A tela está pronta e no ar
em desenvolvimento; estas três são o que ela deixou apontando para o vazio.

- [ ] **T0.19 — Foto da coluna de entrada**
  - Aceite: arquivo na pasta da rota e o import estático ligado; `/entrar` acima de 860px mostra a foto com a marca legível sobre ela
  - Verificar: abrir `/entrar` em 1440px e em 860px; conferir que a marca não some sobre a região clara da foto
  - Arquivos: `apps/cliente/app/(auth)/entrar/PainelDeMidia.tsx` e o arquivo da imagem
  - **Não é código.** A constante `FOTO` no topo do arquivo tem as duas linhas exatas para descomentar, e o véu, a posição da marca e o contraste já estão dimensionados para ela — é por isso que a caixa existe antes da foto. Hoje a coluna mostra a superfície de espera escurecida: espaço reservado honesto, não tela pronta
  - Import estático, **não** caminho em `/public`: assim o `next/image` conhece as dimensões em build e a coluna não pisca enquanto decodifica

- [~] **T0.20 — Termos de uso e Política de privacidade** *(as telas existem; o texto é jurídico)*
  - Aceite: `/termos` e `/privacidade` existem e respondem
  - **Feito:** as duas rotas existem e respondem, com 159 e 148 linhas de conteúdo
  - **Falta:** revisão jurídica do texto, e a base legal por finalidade que o RNF-07 exige — inclusive a da leitura do Instagram do cliente (ADR-0012, Risco 4). Continua **bloqueando o deploy** (T0.16), não a fase

- [x] ~~**T0.21 — Recuperação de senha**~~ *(deixou de existir)*
  - **Removida em 03/10/2026.** Sem senha no app do cliente não há o que recuperar — a RF-57 já estava marcada como substituída no PRD pelo ADR-0014, e `/esqueci-senha` foi apagada junto com `/criar-conta`.
  - O que faz o papel dela: pedir outro link ao agente, ou digitar o próprio número em `/entrar`.

- [ ] **T0.24 — Entrada por código de verificação** *([ADR-0015](../docs/adr/0015-entrada-por-codigo-e-sessao-que-renova.md))*
  - Aceite: quem digita o telefone em `/entrar` recebe no WhatsApp **um código de 6 dígitos e o link**, e qualquer um dos dois cria a sessão. Usar um queima o outro
  - Verificar, e cada um destes é uma provocação, não uma leitura de código:
    - Digitar código errado 5 vezes **mata o registro** — a 6ª tentativa falha mesmo com o código certo
    - Usar o link **depois** de usar o código devolve "já usado"
    - Sem o cookie do pedido, a tela do código manda de volta para `/entrar`
    - Número **sem conta** recebe cookie, vê a mesma tela e falha igual — nada no comportamento, no status ou no cookie distingue de quem tem conta
    - Duas requisições paralelas com o mesmo código: só uma cria sessão
    - **Reenviar mata o código anterior** — o primeiro deixa de funcionar na hora. Sem isto, vinte reenvios dão cem tentativas e o limite de cinco vira decoração
  - A tela do código é a **própria `/entrar`**, em segundo estado decidido pelo cookie no servidor — não uma rota nova. `/entrar/codigo` seria um segmento estático ao lado de `/entrar/[codigo]`, e ler o estado do cookie faz o recarregamento não jogar a pessoa de volta ao campo do telefone
  - **Só a finalidade `entrar`** ganha código. As outras três nascem de iniciativa do agente e não têm tela onde digitar
  - Arquivos: migration nova (`resumo_do_codigo`, `tentativas`), `packages/db/src/links.ts`, `apps/cliente/app/_dados/entrar.ts`, `apps/cliente/app/(auth)/entrar/`
  - O contador de tentativas vai no **banco**, com `update … returning`. Em memória ele não vale nada com várias instâncias — e é o único obstáculo entre 20 bits e a conta de alguém

- [ ] **T0.25 — A sessão renova de verdade** *([ADR-0015](../docs/adr/0015-entrada-por-codigo-e-sessao-que-renova.md) §4)*
  - Aceite: quem usa o portal depois de 15 dias sai com a validade reposta em 30; quem não usa por 31 dias precisa entrar de novo
  - Verificar: injetar o relógio e provar os dois lados da metade da vida — antes não renova, depois renova
  - Arquivos: `middleware.ts` (novo), `packages/auth/src/selo.ts`, `apps/cliente/app/_dados/sessao.ts`
  - **O selo passa para Web Crypto** (`crypto.subtle`): o middleware roda no runtime de borda, onde `createHmac` do `node:crypto` não existe. Isso também é o que faz o selo funcionar no Cloudflare Workers, então a troca ia ser necessária no deploy de qualquer forma
  - `valeRenovar` já existe no port e nunca teve chamador. Esta tarefa é o chamador

- [ ] **T0.26 — Reautenticação para ação sensível** — *bloqueia as telas da Fase 8/9, não a Fase 0*
  - Aceite: desconectar a conta de anúncios e alterar dado de cobrança **exigem link novo**, não a sessão corrente
  - **Por que isto é bloqueante e não desejável:** o Marco decidiu em 04/10/2026 que a sessão **não tem teto absoluto** — enquanto houver uso, ela não morre de velhice. Hoje isso é seguro só porque nenhuma dessas telas existe, e uma sessão imortal consegue apenas *ver*. No dia em que uma delas for construída, esta tarefa é a única contenção para celular vendido, perdido ou emprestado
  - As finalidades `conectar_conta` e `revisar_briefing` já existem em `FinalidadeDoLink` e **nenhuma tela as usa**. É este o andaime a ligar
  - Arquivos: `apps/cliente/app/(app)/configuracoes/conta-de-anuncios/`, a tela de cobrança quando existir

- [x] **T0.27 — O portal numa página** *([ADR-0016](../docs/adr/0016-o-portal-do-cliente-numa-pagina.md))*
  - Aceite: a `/` do cliente é saudação, métricas com filtro, acessos rápidos e novidades, **sem barra lateral**; as 29 rotas continuam respondendo e perdem a moldura
  - Verificar: navegar as 29 rotas sem moldura; o filtro de período muda os números na hora; a `/` antes da ativação continua sendo a jornada
  - Arquivos: `apps/cliente/app/(app)/page.tsx`, `(app)/layout.tsx`, remoção de `(app)/_componentes/Menu.tsx`
  - **O nome do negócio migra para o ponto da decisão** nas três telas com dinheiro — `/plano/midia`, `/ativar/pagamento` e o passo final de criar campanha. Sem isso, tirar a moldura enfraquece o invariante de nomear o negócio em toda ação com dinheiro
  - **Seis telas ganham a migalha "← Início"**: `/anuncios`, `/aprender`, `/configuracoes`, `/plano/midia`, `/plano/estrategico`, `/ativar`. Verificado em 04/10/2026 — as de segundo nível já têm, **as de primeiro não têm nenhuma**, porque o menu era a volta. Sem isto, quem cai em `/anuncios` por link fica sem caminho de volta na interface
  - O sino sai da moldura: novidade passa a existir só na `/`, e isso é consequência aceita (ADR-0016 §6)
  - Revisar em `/estilo` antes de virar tela, como manda a casa
  - **Feito (05/10/2026).** `CartaoDeAcesso` novo em `packages/ui` com 5 testes, provocados; a faixa inteira entrou na vitrine antes de virar tela. A `/` tem as quatro faixas, o filtro de período muda os números de verdade (86 resultados em 7 dias, 171 em 30, verificado em navegador), e `Menu.tsx` e `PainelDeNotificacoes.tsx` saíram.
  - **Achado 1 — a migalha não existia em lugar nenhum de primeiro nível.** O ADR dizia "cada tela já tem a sua volta"; medido, nenhuma das sete tinha. Com a barra fora, quem caía em `/anuncios` por link do agente não tinha saída na interface. Dezesseis migalhas acrescentadas, **incluindo nos estados de erro e vazio** — que é onde a pessoa mais precisa sair, porque não conseguiu o que veio buscar.
  - **Achado 2 — a volta estava copiada em treze telas.** Virou `VoltarPara` em `packages/ui`: treze cópias de um enfeite é dívida, treze cópias do **único** caminho de navegação é um lugar onde uma delas diverge sem ninguém ver.
  - **A erosão fica barrada por teste, não por convenção:** `packages/fixtures/test/caminho-de-volta.test.ts` varre o app e exige a volta em toda tela e em todo desfecho, e recusa a `Moldura` de volta no cliente. Os três provocados — tirar uma migalha de um estado de erro e reimportar a `Moldura` fazem os dois falharem.
  - **Verificado:** 29 rotas em navegador, com os estados `vazio` e `erro` de cada uma — HTTP 200, sem moldura, todas com migalha. Cinco gates verdes, 733 testes.

- [ ] **T0.28 — Ligar o agente na janela do portal** *([ADR-0017](../docs/adr/0017-o-agente-ganha-uma-janela-no-portal.md))*
  - Aceite: a pergunta escrita no painel vai ao agente de verdade, com o contexto da conta, e volta resposta sobre os dados dela
  - Hoje é andaime declarado: `respostas-do-assistente.ts` deriva a resposta dos **dados reais** — qual campanha tem o melhor custo por resultado, quanto da verba já rodou, o que está parado —, mas classifica a pergunta por palavra, como o `parecePedidoDeAcao` do worker. Nada inventa número; o que não existe é entender texto livre
  - **Somente-leitura, e não é limitação temporária** (ADR-0017 §2): o invariante é que texto livre nunca vira escrita direto, e conselho errado custa uma decisão revisável enquanto execução errada custa dinheiro que já saiu
  - Depende de `packages/agents`, que não existe (Fases 3 e 4)
  - Arquivos: `apps/cliente/app/(app)/_componentes/respostas-do-assistente.ts` (sai inteiro), `apps/cliente/app/_dados/assistente.ts`
  - **A assinatura de `responderSobre` é a mesma de propósito**: quando o agente chegar, o painel troca a chamada e não muda

---

## Fechamento da fase

- [ ] **T0.22 — Verificar os critérios de aceite da Fase 0**
  - Aceite: todos os itens do `docs/ROADMAP.md` Fase 0 marcados **com evidência** — saída de teste, log de CI ou verificação manual registrada
  - Verificar: `gsd-verify-work`
  - Nada é marcado por "parece certo"

- [ ] **T0.23 — Gate de segurança da fase**
  - Aceite: `gsd-secure-phase` sem achado aberto de severidade alta
  - Verificar: `SECURITY.md` da fase gerado e revisado
