# Tasks — Fase 0 (Fundação)

Ordenadas por dependência. Nenhuma task depende de algo posterior a ela.

---

## Calendário (dia 1, em paralelo ao código)

- [~] **T0.1 — ~~Solicitar developer token do Google Ads~~** *(adiada para pós-MVP)*
  - **Reclassificada em 01/10/2026 pelo ADR-0011.** O Google saiu do MVP; nada do lançamento depende desta fila
  - Continua valendo solicitar cedo quando a fase pós-MVP abrir — fila não encurta esperando
  - Deixou de ser a primeira task da fase

- [ ] **T0.2 — Auditar escopo real dos tokens Meta** *(agora a primeira task da fase)*
  - **Achado pelo MCP da Meta (12/10/2026):** o app de login (`4382828092045838`) está publicado mas **nunca foi enviado para análise** — só `public_profile`, `email` e `openid` aprovados; `ads_management`, `ads_read`, `business_management`, `pages_show_list`, `pages_read_engagement` e `instagram_basic` sem acesso avançado. Funciona para quem tem papel no app: no beta, cada cliente entra como **testador**. Há um rascunho de análise nunca enviado com ~70 permissões; enviar só as seis. Política de privacidade, termos e exclusão de dados ainda apontam para `marketize-app.lovable.app`. Conformidade dos dois apps: sem pendências
  - O portal volta por `https://app.semarketize.com/instagram/callback`, que já estava cadastrado — o MCP não escreve na lista de endereços de retorno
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

- [x] ~~**T0.16 — Deploy na Cloudflare**~~ *(substituída pela Hostinger)*
  - **Fechada em 12/10/2026.** Os apps não foram para a Cloudflare: rodam na Hostinger Business desde 08/10, ao lado do worker, cada um com site e build próprios (`pnpm run implantar:cliente`, `implantar:gestor`, `implantar:worker`). O que o aceite pedia de fundo — os dois domínios no ar, com TLS e builds separados — está cumprido lá; conferido em 12/10 com `app` e `gestor` respondendo em HTTPS pela CDN da Hostinger. Registro na emenda de 12/10/2026 do ADR-0001
  - O que a troca deixou para trás virou a T0.29

- [ ] **T0.29 — WAF na frente do gestor**
  - Por quê: o DNS de `semarketize.com` está na Cloudflare, mas `app`, `gestor` e `worker` apontam direto para a CDN da Hostinger, sem passar pelo proxy dela. O WAF e a proteção contra DDoS e robôs — o argumento principal do ADR-0001 para a Cloudflare — **não estão na frente do painel que acessa todas as contas** (emenda de 12/10/2026)
  - Aceite: `gestor.semarketize.com` atende passando por um WAF, com TLS de ponta a ponta, e o login do operador continua funcionando
  - Verificar: a resposta do gestor traz a marca do proxy (`cf-ray`, no caso da Cloudflare); uma regra de bloqueio de teste barra a requisição e, desligada, libera
  - Primeira opção a testar: ligar o proxy da Cloudflare (a nuvem laranja) no registro do `gestor`, com SSL em **Full (strict)** — o modo Flexible manda o trecho Cloudflare → Hostinger sem cifra e costuma dar laço de redirecionamento
  - **Cuidado com o `worker`:** se ele também passar pelo proxy, a proteção contra robôs pode barrar a Meta e o Asaas, e webhook barrado é mensagem e pagamento perdidos. Se entrar, só com regra que libere `/whatsapp` e `/asaas`, e provado com uma entrega real de cada um
  - Arquivos: nenhum no código — DNS e painel da Cloudflare. É tarefa do Marco; o passo a passo vai para `docs/guia-passo-a-passo.md` quando ela for pega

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
  - **Falta:** revisão jurídica do texto, e a base legal por finalidade que o RNF-07 exige — inclusive a da leitura do Instagram do cliente (ADR-0012, Risco 4). Era para **bloquear o deploy** (T0.16), não a fase — mas os apps subiram na Hostinger em 08/10 sem ela, e a revisão segue pendente com o sistema já no ar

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

---

# Agente — conversa e Estrategista (Fases 1 a 3)

Aberto em 11/10/2026, depois de a verificação mostrar que não havia nenhuma
chamada a modelo no código. Contrato em [`docs/AI-SPEC-agente.md`](../docs/AI-SPEC-agente.md).

- [x] **T3.1 — AI-SPEC do agente** — falhas críticas, rubrica do domínio, custo, avaliação, guardrails
- [x] **T3.2 — `packages/agents`** — porta do modelo, adaptador da Anthropic (único arquivo que importa o SDK), conversa e Estrategista com saída estruturada
  - **Evidência:** 29 testes com modelo falso; o prompt estável é provado idêntico entre pessoas (é o prefixo do cache) e a tabela da taxa sai de `FAIXAS`, não de texto à mão
  - **Achado:** a expressão que remove link inventado comia o ponto final da frase. Pego pelo teste
- [x] **T3.3 — Migration 0005** — `conversa_mensagens`, `contextos_do_negocio` (versionado), `planos_estrategicos`
  - **Evidência:** 20 testes contra Postgres real; o cliente não lê o histórico, a conta B não lê nem aprova o plano da A, o cliente não reescreve o texto do plano, um plano sendo escrito por negócio. `check-rls` verde migration a migration
- [x] **T3.4 — O agente no worker** — 200 para a Meta antes do modelo, fila por número, andaime quando falta chave ou o modelo falha
  - **Evidência:** 20 testes ponta a ponta. **Provocados:** sem o portão do cadastro, 2 falham; deixando a conversa gravar briefing de quem tem dois negócios, 1 falha
  - **Achado:** as frases fixas convidavam a mandar áudio, que nem o andaime nem o agente entendem. Trocadas por "pode me mandar por escrito?"
  - **Achado na revisão:** gravar o link no histórico poria o código do link mágico em texto puro no banco. O histórico guarda um marcador; teste prova que o código não aparece em `conversa_mensagens`
  - Teto de 40 mensagens por número por hora antes do modelo — o webhook é público e cada mensagem é uma chamada paga
- [x] **T3.5 — Portal** — link do agente com destino em lista fechada (`?para=`), `/plano/estrategico` lendo o plano real, aprovação como cliente
- [ ] **T3.6 — Rodar a avaliação contra a API** (`pnpm --filter @marketize/agents avaliar`, ~US$ 1,50 a rodada)
  - Antes: Marco confere as expectativas em `packages/agents/avaliacao/casos.ts` — é rascunho até isso
  - O juiz do plano só vira portão depois de calibrado contra a leitura do Marco
- [ ] **T3.7 — Ligar em produção**
  - Hostinger, **worker**: `DATABASE_URL`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TOKEN`, `URL_DO_PORTAL`, `OPENROUTER_API_KEY` (a Anthropic direto saiu em 12/10/2026, ADR-0019). Hoje `/whatsapp` responde 503 lá
  - Hostinger, **app**: `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TOKEN`, `WHATSAPP_NUMERO_DO_AGENTE` — sem elas o `/entrar` não envia nada
  - `pnpm db:migrate` no Supabase (aplica a 0005)
  - Meta: o webhook aponta para uma função de um projeto Supabase antigo (`urrtwbqmakctvjjvohbt`), que não responde. Trocar para `https://worker.semarketize.com/whatsapp` **depois** das variáveis do worker — a Meta recusa endereço que não responde ao aperto de mão
- [ ] **T3.8 — Nome de exibição na Meta** — "Marketize" está `DECLINED` e não foi reenviado; o envio fica limitado até a aprovação. Pôr `semarketize.com` no ar antes de reenviar (hoje entrega o certificado de outro domínio)
- [ ] **T3.9 — LGPD do agente** — a conversa vai ao OpenRouter e ao fornecedor do modelo para ser respondida: a política de privacidade precisa nomear o processamento por IA e o operador, e o histórico precisa de prazo de retenção (proposta: 12 meses após a última mensagem)
- [ ] **T3.10 — Áudio** — a API do modelo não recebe áudio; o RF-63 pede. Escolher fornecedor de transcrição, com custo
- [ ] **T3.11 — Cliente com dois negócios** — hoje a conversa não grava briefing dele (o modelo não escolhe conta). Falta a escolha por menu numerado, decidida pelo código

**Fora deste bloco, e é o que separa daqui o lançamento:** Gestor de Mídia (Fase 4), leitura e escrita de Ads (Fases 5 e 7). E a T0.24: o `/entrar` manda o link em texto livre, que a Meta recusa para quem não falou com o número nas últimas 24h — precisa do modelo `codigo_de_verificacao`, já aprovado na Meta em 11/10/2026.

---

# Beta em 9 dias — 11/10 a 20/10/2026

Decidido em 11/10/2026 ([ADR-0019](../docs/adr/0019-modelos-por-openrouter-escolhidos-por-tarefa.md) e [ADR-0020](../docs/adr/0020-beta-em-nove-dias-com-gestao-de-campanha.md)): **o agente gerencia a campanha desde o primeiro dia**, e os modelos passam pelo OpenRouter, um por tarefa. O que só o Marco faz está em [`docs/guia-passo-a-passo.md`](../docs/guia-passo-a-passo.md), com a parte indicada em cada dia.

Referência de código: o app antigo (`~/Downloads/Marketize App.zip`, em `supabase/functions/`): `_shared/meta-ads.ts`, `meta-ads-create-{campaign,adset,ad}`, `tool-meta-ads-launch`, `instagram-callback`, `_shared/encryption.ts`, `_shared/meta-ads-budget.ts`, `_shared/knowledge-ads.ts`. **Não copiar `instagram_actor_id`** (morto desde 09/09/2025).

## Dia 1 — sáb 11/10

- [x] ADR-0019 (OpenRouter) e ADR-0020 (escopo do beta), guia passo a passo
- [x] **B1 — Adaptador OpenRouter** em `packages/agents` (`openrouter.ts`), modelo por tarefa por variável, `require_parameters` e `data_collection: 'deny'` em toda chamada, cache explícito nos modelos da Anthropic, reserva pela lista `models`
  - **Evidência:** 13 testes com `fetch` dublê — as três condições em toda chamada, cache só em modelo da Anthropic, crédito acabado e erro de rede viram falha, custo informado pelo OpenRouter gravado
- Marco: guia, Partes 1, 2 e 3

> **Replanejado em 11/10/2026, depois da conversa com o Marco** (ADR-0020, emenda). O beta acontece inteiro no WhatsApp: a pessoa pede, o agente monta a proposta, "SIM" sobe a campanha. **A meta do beta: a conta do Marco (semarketize@gmail.com) manda texto ou áudio e a campanha aparece ligada no Gerenciador de Anúncios.** A conta de teste não paga taxa. O plano estratégico e o plano de mídia no portal saem do caminho crítico.

## Dia 2 — dom 12/10

- [x] **B2 — `packages/ads`** *(feito em 11/10, falta métricas e a renovação ligada)*: cliente da Graph API (versão por variável); erro de token vencido e de limite de uso (do app antigo); troca e renovação de token; cifra AES-GCM; leitura de contas de anúncio, Páginas, Instagram e posts; envio de imagem por bytes (`/adimages`); criação de campanha, conjunto, criativo (`instagram_user_id` com `page_id`, nunca `instagram_actor_id`) e anúncio; ligar e pausar; métricas. Testes com `fetch` dublê
  - **Feito:** `graph.ts` (cliente, token no cabeçalho, erro legível da Meta, classificação token/limite), `cifra.ts` (AES-256-GCM, detecta adulteração), `oauth.ts` (link com `config_id` ou permissões, troca do código, token de 60 dias, `debug_token`), `descoberta.ts` (contas de anúncio, Páginas com Instagram e endereço, posts, chave de cidade), `campanha.ts` (`subirCampanha` com teto relido, retomada sem duplicar, post ou foto, liga os três níveis; `pausar`). 13 testes
  - **A validar no primeiro teste real (T0.2):** os nomes de objetivo e de destino em `OBJETIVOS`, o `call_to_action` do criativo de post, e `advantage_audience: 0`
  - **Falta:** métricas (`insights`) para o B9; chamar `estender` quando faltar menos de 7 dias para o token vencer
- [x] **B3 — Migration 0007** *(a 0006 ficou com o código de seis números)*: `conexoes_meta` (token cifrado, que o papel do cliente não lê — grant por coluna), `propostas_de_campanha` (uma pendente por negócio), `campanhas` (`unique (proposta_id)`, progresso para retomar), e **`controles_da_conta`** no lugar de colunas em `accounts` — o cliente tem `update` em `accounts`, e a isenção ali seria uma que ele mesmo se daria (ADR-0020, registro de construção)
  - **Evidência (11/10):** `packages/db/test/campanhas.test.ts`, 15 testes — cliente não lê o token nem a conexão de outro negócio, não se isenta, escolha só entre as opções da Meta, dois SIM sobem uma campanha só. `db:check-rls` verde. **Aplicada em produção** junto com a 0005 (que faltava lá) e a 0006
- [x] **WhatsApp ligado (12/10):** chaves nos sites da Hostinger, webhook trocado do Supabase antigo para `worker.semarketize.com/whatsapp` pelo MCP da Meta (só o campo `messages`), conta do WhatsApp inscrita no app. O primeiro "oi" real foi respondido
  - OpenRouter: chave válida, mas **sem crédito** (US$ 0) e **sem limite de gasto** na chave — o agente usa as frases prontas até o crédito entrar
- Marco: **mandar as diretrizes de campanha**

## Dia 3 — seg 13/10

- [x] **B4 — Conectar no portal** *(código pronto; falta o segredo do app para o teste real)*: `/conectar/meta` (com `state` em cookie, conferido em tempo constante) e `/conectar/meta/retorno`; token cifrado antes do banco; `/ativar/conectar` com os desfechos reais e a escolha de conta e Página quando há mais de uma; **Instagram sem Página detectado aqui** (ADR-0012). O agente manda o link de conectar quando a pessoa pede campanha sem ter conectado
  - Sem `META_LOGIN_APP_SECRET` no ambiente, a tela diz que a conexão ainda não está ligada — não mostra botão que falharia
- [ ] **T0.2 de verdade**: conectar a conta do Marco e registrar escopos concedidos, tipo de token, moeda da conta
- [ ] Marcar a conta do Marco como isenta (operador, pelo banco, com `audit_log`)
- Marco: guia, Parte 5 (site e nome)

## Dia 4 — ter 14/10

- [x] **B5 — A campanha pela conversa**: intenção `propor_campanha` e o pedido na saída do agente; regras em `packages/core/src/campanha` (objetivo da lista fechada, pisos do app antigo, 1–30 dias, idade 18–65, raio 1–50 km, **teto de R$ 3.000 por campanha no beta**); lista numerada dos últimos posts; proposta gravada e resumo nomeando o negócio + "responda SIM"; **o SIM é conferido antes do modelo**, e "sim, mas muda…" não é SIM
  - As diretrizes ainda são o **rascunho** em `knowledge/diretrizes-de-campanha.ts` — esperam o texto do Marco (guia, Parte 0)
- [x] **B6 — Subir**: interruptor geral e da conta → isenção (sem B11, só conta isenta sobe) → mesma conta de anúncio da proposta → proposta aceita numa transação com a campanha → `subirCampanha` (orçamento total lido de volta) → aviso no WhatsApp com o link do Gerenciador. Falha no meio fica registrada com o progresso, nada é ligado
  - **Evidência (11/10):** `apps/worker/test/campanha.test.ts`, 10 testes ponta a ponta com a Graph simulada, e mutação conferida (tirar a trava da isenção derruba o teste certo)
- [ ] **Primeira campanha real**, por texto, na conta do Marco

## Dia 5 — qua 15/10

- [ ] **B7 — Voz**: baixar o áudio do WhatsApp, transcrever com Gemini pelo OpenRouter, seguir como texto. Testar com áudio de verdade (OGG com Opus)
- [ ] **B8 — Criativo**: lista numerada dos últimos posts do Instagram ("1, 2 ou 3?"); **foto mandada no WhatsApp vira imagem do anúncio** (RF-55)
- Marco: guia, Parte 1 a 5 concluídas; **teste completo** (guia, Parte 9, sem pagamento)

## Dia 6 — qui 16/10

- [ ] Corrigir o que o teste do Marco mostrar
- [x] **B9 — "Como estão meus anúncios?"**: métricas da Meta (gasto, alcance, resultados, custo por resultado), em linguagem de dono — *feito em 13/10, ver L8*
- [x] **B10 — Pausar e retomar** pelo WhatsApp, com confirmação — *feito em 13/10, ver L8*

## Dia 7 — sex 17/10

- [~] **B11 — Cobrança para quem não é isento** — *código feito em 13/10, falta a conta no Asaas (ver L1)*: o mês pago antes (verba diária × dias até o fim do mês, ou verba do mês); PIX na conversa em três mensagens (RF-62); só sobe depois do webhook; complemento no meio do mês paga só a diferença; aviso de renovação no fim do ciclo. Cliente no Asaas criado por conta, com o documento pedido no primeiro pagamento
- Marco: guia, Parte 6 (Asaas) pronta

## Dia 8 — sáb 18/10

- [ ] **`gsd-secure-phase`** — gate obrigatório: escrita na conta de anúncio, token cifrado, teto, interruptor, isenção só por operador, isolamento
- [ ] Avaliação dos agentes no OpenRouter, com casos de pedido de campanha (T3.6)
- [ ] Política de privacidade: IA (OpenRouter e fornecedor), acesso à conta de anúncio, áudio, retenção (T3.9)

## Dia 9 — dom 19/10

- [ ] Ensaio com 1 ou 2 clientes amigos (testadores do app de login, se as permissões estiverem em acesso padrão)
- [ ] Ajustes finais e publicação (guia, Parte 8)

## Seg 20/10 — beta aberto

**Entrar e cadastrar pelo site — prontos em 11/10/2026** ([ADR-0021](../docs/adr/0021-codigo-pelo-modelo-aprovado-e-cadastro-pelo-site.md)):

- [x] **`/entrar` com código pelo modelo `codigo_de_verificacao`** (era T0.24, depois do beta): o link em texto livre não chegava a quem estava fora da janela de 24 horas. As seis guardas do ADR-0015 §3 em `packages/db/src/codigos.ts`, o limite de pedidos no banco, e o envio depois da resposta (o tempo de resposta entregaria quem é cliente)
- [x] **Bug do telefone digitado:** "(31) 99999-8888" virava `+31…`, um número da Holanda — o `/entrar` antigo nunca achou ninguém. `telefoneDigitado` assume Brasil; `grafiasDoNumero` procura o celular com e sem o 9
- [x] **`/criar-conta` de verdade:** código pelo modelo, **CPF ou CNPJ obrigatório** (decisão do Marco, igual ao cadastro pelo link), conta numa transação só, contato com o `wa_id` canônico da Meta. O Google fica escondido até existir
  - **Evidência (11/10):** `packages/db/test/codigos.test.ts` (24 testes) e `packages/whatsapp/test/telefone.test.ts`; no navegador, com o banco local: código errado recusado, código certo entrou ("Olá, Marcos"); cadastro completo terminou em "Pronto, Joana!" com contato, usuário e negócio gravados juntos
- [x] `pnpm dev:completo` voltou a subir: o runner de migrations passou a exigir `DATABASE_URL_ADMIN`, e o script agora aponta as duas URLs para o banco local — explicitamente, para nunca herdar a de produção
- [ ] Sessão que renova no middleware (ADR-0015 §4) — continua não feita; a sessão vale 30 dias cravados

## Ponto de retomada — 12/10/2026 (ler antes de continuar)

**Feito e no ar (main `de96209`):** zoom de pinça travado no portal (decisão do Marco, sabendo do custo de acessibilidade); conta de teste isenta: "Decor Colors", `fazemarcola@gmail.com`, número 75 99201-0016 (gravado como `+557592010016`, sem o 9). Antes disso: WhatsApp ligado ao worker novo; cadastro único em `/criar-conta` (o link do agente `/cadastro/<código>` redireciona para `?convite=`), com código em caixinhas, "WhatsApp confirmado!", CPF ou CNPJ por botão com dígito verificador, animações e campos a 16px (era o zoom do iPhone que causava a rolagem lateral); o portal em produção mostra o negócio real e o estado vazio, nunca o dado de exemplo.

**Esperando o Marco:**
- [ ] **Crédito no OpenRouter**: em 12/10 ele disse que adicionou, mas a API mostrava US$ 0 na conta da chave (`curl https://openrouter.ai/api/v1/credits` com a chave do `.env`). Conferir se foi na mesma conta da chave `marketize-producao`; pôr limite de US$ 15 na chave. Sem crédito o agente só usa frases prontas e não monta campanha
- [ ] Depois do crédito: **primeira campanha real** pelo WhatsApp do 75 99201-0016 (conta isenta) — conectar a Meta em `/ativar/conectar`, pedir a campanha, responder SIM; valida os parâmetros da Meta (T0.2)
- [ ] `semarketize@gmail.com` **não existe** como conta, e o 75 99279-4737 nunca falou com o agente. Ele vai cadastrar por esse número com esse e-mail → `pnpm --filter @marketize/db isentar-conta --email semarketize@gmail.com` (roda contra produção pelo `.env`). Se o Facebook dessa conta não for admin do "App da Marketize", entra como testador no painel da Meta (o MCP não adiciona pessoas)
- [ ] Trocar política, termos e exclusão de dados do "App da Marketize" no painel da Meta (guia, Parte 2.1)
- [ ] Diretrizes de campanha (guia, Parte 0)

**Para abrir a outros usuários:** a lista completa está na seção "Lançamento", no fim deste arquivo (levantada em 12/10/2026). Ela substitui a lista curta que ficava aqui.

**Próximo trabalho de código:**
- [ ] Ligar dado real nas telas que em produção agora mostram o vazio: `_dados/` ainda lê `packages/fixtures` em `marca`, `ofertas`, `criativos`, `notificacoes`, `solicitacoes`, `cobrancas`, `pagamento`, `planos`, `atividade` e o progresso dos cursos. Começar por `/anuncios`, lendo a tabela `campanhas`
- [ ] Sessão que renova no middleware (ADR-0015 §4)

**Fica para depois do beta, nesta ordem:** parar a campanha quando o custo por conversa passar do alvo · relatório diário automático · Estrategista e plano de mídia no caminho · campanha criada pelo agente sozinho (nível 1). O cadastro com Google saiu da lista: foi descontinuado em 12/10/2026 (ADR-0021).

---

# Lançamento — o que falta para abrir a outros usuários

Levantado em 12/10/2026, a pedido do Marco: o que separa o sistema de hoje de um que aceita gente de fora, pagando. Cada item diz quem faz — **Marco** (painel, conta, texto, decisão) ou **código** — e o que já tinha tarefa aponta para ela, em vez de repetir.

**Onde estamos:** cadastro, entrada por código, o agente no WhatsApp, a conexão com a Meta e a campanha pela conversa estão construídos e no ar na Hostinger. Mas só conta **isenta** sobe campanha, porque a cobrança não existe; a IA está nas frases fixas, por falta de crédito; e a Meta só deixa conectar quem é testador do app.

## 1. Sem isto, ninguém de fora entra

- [~] **L1 — Cobrar a taxa** (B11 + Asaas). *Código: feito em 13/10/2026* — o SIM de quem paga manda o PIX em três mensagens, a campanha sobe quando o webhook confirma, e a taxa volta se ela não subir; cliente do Asaas por conta; ciclo e verba sem taxa do banco (migrations 0008 e 0009, aplicadas em produção). Evidência: 25 testes de banco (`cobranca-na-conversa.test.ts`) e 8 ponta a ponta no worker (`campanha.test.ts`). *Falta só o Marco:* a conta no Asaas e as chaves (guia, Parte 6 — o `.env` já tem as linhas e o token do webhook). *Fica para depois:* o aviso de renovação do fim do ciclo (precisa do L18)
- [ ] **L2 — Análise da Meta com as seis permissões** (achado da T0.2). Sem ela, só testador do app conecta a conta de anúncio. *Conferido pelo MCP em 13/10:* verificação da empresa aprovada; política e termos já no domínio próprio; o endereço de exclusão ainda aponta para `/privacidade` (trocar para `/exclusao-de-dados` depois do deploy); e-mail de contato não verificado; o rascunho de ~70 permissões trava o envio. O que manter, o que excluir, os textos para colar e o roteiro do vídeo estão em [`docs/analise-do-app-da-meta.md`](../docs/analise-do-app-da-meta.md). *Depende do L4:* a Meta exige que cada permissão tenha sido usada pelo app antes, e o vídeo mostra o fluxo real. *Marco:* verificar o e-mail, gravar o vídeo, o questionário de uso de dados e o envio
- [ ] **L3 — Crédito no OpenRouter, com limite na chave** (ponto de retomada). Sem crédito, o agente só usa frases prontas e não monta campanha
- [ ] **L4 — A primeira campanha real** (ponto de retomada, T0.2): conta isenta, conectar, pedir, SIM. É o que valida os nomes de objetivo, o `call_to_action` e o `advantage_audience` contra a Meta de verdade
- [ ] **L5 — As regras do agente, escritas e avaliadas.** *Marco:* as diretrizes de campanha (guia, Parte 0) — hoje é rascunho em `knowledge/diretrizes-de-campanha.ts`. *Código:* a avaliação (T3.6). É o portão de go-live da Fase 11: o agente decide onde vai o dinheiro do cliente
- [~] **L6 — LGPD mínima para dado de terceiro** (T0.20 e T3.9). *Corrigido em 13/10:* a política já tinha prazo de guarda por tipo de dado (§8) e o caminho para pedir exclusão (§9) — o que faltava era nomear as empresas, e agora nomeia: Meta, OpenRouter e o fornecedor do modelo, Asaas, Supabase e Hostinger. A página `/exclusao-de-dados` dá o prazo de 15 dias. **Não existe exclusão automática no produto**: o pedido é atendido à mão, como a página diz. *Marco:* a revisão jurídica do texto, e decidir se a conversa fica "enquanto a conta existir" (como está) ou 12 meses depois da última mensagem (a proposta da T3.9)
- [ ] **L7 — Portão de segurança antes do primeiro dinheiro de cliente** (Dia 8 do beta): `gsd-secure-phase` sobre escrita na conta de anúncio, token cifrado, teto, interruptor, isenção só por operador e isolamento
- [x] **L8 — "Como estão meus anúncios?" e "pausa"** (B9 e B10) — *feito em 13/10/2026, na conversa*: a pergunta responde com os 7 dias de cada campanha, lidos da Meta; "quero pausar" pergunta, "PAUSAR" pausa, "RETOMAR" liga de novo — decididos pelo código, antes do modelo, então funcionam sem crédito de IA. Evidência: 5 testes ponta a ponta. *A validar na primeira campanha real (L4):* o tipo de ação que a Meta devolve como "conversa iniciada"

## 2. O app cliente

Em produção, as telas sem dado real mostram o estado vazio, nunca o exemplo (12/10/2026). O que falta:

- [x] **L9 — Remover o login com o Google** — feito em 13/10/2026 (`98ec6e3`)
- [x] **L10 — Remover a Anthropic direto** — feito em 13/10/2026 (`a2c0c29`): adaptador, SDK e o desvio de `ambiente.ts` saíram. *Falta o Marco:* tirar `ANTHROPIC_API_KEY` da lista do worker na Hostinger (hoje é ignorada)
> **Sobre o interruptor da L11, atualizado em 15/10/2026:** no **painel do gestor** ele já chama a Meta de verdade (`/contas/[id]/campanhas`), com a ordem certa — plataforma primeiro, banco depois. No **portal do cliente** ele continua só mudando a tela, e a armadilha abaixo segue valendo inteira para lá.

- [ ] **L11 — `/anuncios` lendo a tabela `campanhas`.** Já existe o que ela precisa: `campanhasDaConta` (banco, pela RLS), `metricasDaCampanha` e `estadoNaMeta` (Meta), `pausar`/`retomar`. Faltam a tela e duas armadilhas achadas em 13/10: o **interruptor de pausar da lista e do detalhe só muda a tela** (não chama a Meta) — com campanha real, ligá-lo a uma ação de verdade antes de mostrar; e **a decisão do modal "Subir campanha"** (ADR-0020, registro de 13/10, item 9 — recomendação: só mandar o pedido para a conversa, onde a cobrança acontece). Hoje nada disso aparece em produção: a tela mostra o estado vazio
- [~] **L12 — Cobranças e pagamento reais** — *o cálculo do portal já lê o ciclo do banco* (13/10; antes usava o `CICLO_DEMO`). Faltam as telas: `_dados/cobrancas.ts` (histórico e memória de cálculo) e `cicloAtual()`/`verbaSemTaxa()` em `_dados/campanhas.ts`, que ainda devolvem o exemplo — trocar por `estadoDoCiclo`
- [ ] **L13 — Negócio e criativos reais** (`_dados/negocio.ts`, `_dados/criativos.ts`): o negócio ainda tira marca, ofertas e perfil do exemplo, e a galeria do ADR-0012 é toda fixture
- [~] **L14 — Solicitações, notificações e atividade** — *o canal existe desde 15/10/2026.* O pedido de ajuda do portal abre exceção de verdade (`_dados/suporte.ts`) e chega à `/` do gestor; o que falta é o **histórico do lado do cliente** (`_dados/solicitacoes.ts` ainda é fixture) e a tela da conta no painel (P2 do ponto de retomada de 15/10). `notificacoes.ts` e `atividade.ts` seguem fixture
- [ ] **L14b — Solicitações, notificações e atividade** (`_dados/solicitacoes.ts`, `notificacoes.ts`, `atividade.ts`). Menos urgente: o pedido acontece na conversa, e a tela é histórico
- [ ] **L15 — A sessão renova** (T0.25). Hoje vale 30 dias cravados, e quem usa todo dia é derrubado no 31º. Não bloqueia; incomoda
- Fora do lançamento: `cursos` e `planos` (área de membros, Fase 10, e o upsell da Q7)
- A T0.26 (link novo para ação sensível) continua sem bloquear: não existe tela de desconectar a conta de anúncio nem de alterar cobrança. Passa a bloquear no dia em que uma delas nascer

## 3. Operação e segurança

- [ ] **L16 — Saber quando quebra.** Não há monitoramento de erro nem de disponibilidade: a falha de build de 12/10, que deixou a produção quatro deploys atrás, só apareceu porque alguém olhou. *Pronto do lado do código (13/10):* `/saude` nos três endereços (`app`, `gestor` e `worker`), respondendo "ok" sem tocar no banco. *Marco:* criar o alerta num serviço de monitoramento gratuito (UptimeRobot, por exemplo) apontando para os três `/saude`, e os alertas do banco (T0.18)
- [ ] **L17 — Backup e volta atrás.** Confirmar o backup do Supabase no plano contratado e escrever como voltar um deploy na Hostinger, testado — critério da Fase 11
- [ ] **L18 — Mensagens fora da janela de 24 horas.** Só o modelo `codigo_de_verificacao` está aprovado na Meta. O aviso de renovação do fim do ciclo (B11) e qualquer mensagem que o sistema mande sem a pessoa ter falado antes precisam de modelo aprovado, ou a Meta não entrega. *Código:* listar quais. *Marco:* aprovar na Meta
- [ ] **L19 — Nome "Marketize" no WhatsApp** (T3.8, guia Parte 5): recusado, e o envio fica limitado até a aprovação. Depende do site `semarketize.com` no ar
- [ ] **L20 — WAF na frente do gestor** (T0.29)
- [ ] **L21 — Conferir e fechar T0.13 e T0.14.** O login do operador por e-mail e senha existe desde 08/10 (`6eb0bdf`), e as duas tarefas seguem abertas
- [ ] **L22 — Confirmar que o CI roda no GitHub a cada envio.** A T0.4 registra que ele nunca tinha rodado lá, e o `gh` não está instalado nesta máquina para conferir

## 4. Decisões do Marco

- **Cliente com dois negócios** (T3.11): hoje a conversa não grava o briefing de quem tem dois. Lançar com um negócio por pessoa, ou construir a escolha por menu antes?
- **Áudio** (B7, T3.10): o RF-63 pede, e o beta prometia texto ou áudio. Lançar só com texto, ou esperar a transcrição?
- **Upsell premium** (Q7): o agente oferece criativo premium, e a assinatura não existe. Desligar a oferta no lançamento, ou decidir o meio de pagamento agora?
- **Revisão jurídica** (T0.20): o sistema já está no ar sem ela. Ela vira condição antes do primeiro cliente de fora?

## Ordem sugerida

1. **Marco, em paralelo, desde já:** L3 (crédito), L2 (os textos da Meta no domínio próprio), a conta no Asaas (L1), as diretrizes (L5), o jurídico (L6) e as quatro decisões acima
2. **Código, nesta ordem:** L9 e L10 (limpeza curta) → L4, assim que houver crédito → L1 com L12 → L8 com L11
3. **Antes do primeiro cliente pagante:** L7, L6 publicada, L16, L17 e L18
4. **Logo depois de abrir:** L13, L14, L15, L19, L20, L21 e L22

---

## Ponto de retomada — 15/10/2026: o painel do gestor (ler antes de continuar)

Escrito para ser lido por quem chega sem o contexto da sessão que fez isto.
**Tudo abaixo está em `origin/fase-3/agente-com-ia`**, do commit `cbe9877` ao
`7cf5918`. Portões verdes: typecheck 12/12, lint, format, e os 10 pacotes de
teste.

### O que mudou, e por quê

O painel do gestor era **uma casca de interface com login real**: dos 12
módulos de `apps/gestor/app/_dados/`, só quatro tocavam o banco, e os quatro
eram de autenticação. "Aprovar", "Recusar" e o `KillSwitch` eram botões sem
handler. Enquanto isso, o produto prometia socorro humano em **quinze lugares**
— dez frases fixas do worker dizendo "a equipe já foi avisada", o prompt do
modelo, o modal de ajuda do portal e o "pedir que a equipe conecte" — e não
existia canal nenhum: a promessa virava `console.warn`.

Agora existe. Em ordem de dependência:

| Onde | O quê |
|---|---|
| `packages/core/src/autonomia/` | O motor do ADR-0010 com a **terceira origem** (`operador`). Não é o motor completo da Fase 7 |
| migration `0010_operacao.sql` | `excecoes`, `controles_globais`, `atendimento_humano` |
| migration `0011_exclusao_de_dados.sql` | um grant: `delete on conversa_mensagens to marketize_sistema` |
| `packages/db/src/operacao.ts` | caixa de entrada, interruptor geral, atendimento humano |
| `packages/db/src/suporte.ts` | destravar entrada, corrigir cadastro, ler e responder conversa |
| `packages/db/src/intervencao.ts` | campanha, dinheiro, conexão com a Meta, anonimização |
| `packages/db/src/carteira.ts` | a carteira do painel, derivada — nunca de coluna de estado |
| `apps/worker/src/excecoes.ts` | o catálogo das quinze situações, com as chaves num lugar só |
| `apps/gestor/app/(app)/` | a `/` real, a conversa, as campanhas, o painel de intervenção |

### Cinco decisões que **não** devem ser re-derivadas

1. **Toda escrita de operador exige motivo escrito**, e o motor recusa sem ele.
   Dinheiro e irreversível exigem `admin` — conferido em **duas** camadas, no
   motor e dentro de `packages/db` (`exigirAdmin`). A assimetria entre as duas
   foi um achado de segurança; não a reintroduza.
2. **Escrita e `audit_log` na mesma transação, sempre.** O padrão é
   `definirControlesDaConta`. Se a auditoria falha, a escrita volta atrás.
3. **Leitura que compõe a mesma tela não audita de novo.** `operador.leu_conta`
   cobre a tela da conta; o enriquecimento (carteira, diagnóstico de entrada)
   não grava linha própria, senão a trilha afoga em ruído e deixa de responder
   "quem viu o dado de quem". O contador do menu conta em vez de listar pelo
   mesmo motivo.
4. **Funções de suporte rodam como `sistema` com o operador auditado**, e isso é
   *mais* seguro que dar grant ao operador: `links_magicos` é tabela de
   credencial, e nenhum papel de cliente ou operador tem grant ali. A porta é a
   função, que devolve diagnóstico e nunca o segredo.
5. **A Meta antes do banco.** Pausar grava `pausada` só depois de a plataforma
   aceitar. Gravar antes faria o painel dizer que a campanha parou enquanto ela
   continua gastando.

### O que falta — **só a P4** (atualizado em 16/10)

P1, P2 e P3 estão em `origin/fase-3/agente-com-ia`, de `8b0612c` a `5cb8204`.
Portões verdes: typecheck 12/12, lint, format, e os 10 pacotes de teste.

- [x] **P1 — `/auditoria` com dado real.** Feito em 16/10 (`8b0612c`).
  `packages/db/src/trilha.ts`, com filtro por conta, ator e período; a tela
  ganhou barra de filtros por link, em componente de servidor. **Ler a trilha
  é evento da trilha** (`operador.leu_trilha`), e a tela diz isso ao pé

- [x] **P2 — `/contas/[id]/solicitacoes` com as exceções daquela conta.** Feito
  em 16/10 (`a6073ef`). `historicoDeExcecoes` em `operacao.ts`, e a tela deixou
  de desenhar `Solicitacao`: os verbos agora são os da fila ("Resolvida", "Não
  era nada"), porque não se aprova uma falha de plataforma

- [x] **P3 — `/atividade` dos agentes com dado real.** Feito em 16/10
  (`5cb8204`), **sem tabela nova** — ver a decisão abaixo

- [ ] **P4 — Aplicar as migrations 0010 e 0011 em produção.** `pnpm db:migrate`
  contra o Supabase. **Só o Marco manda fazer** — é escrita em produção.
  Conferido em 14/10: produção está na 0009, com 22 tabelas. Até isso acontecer
  o painel em produção continua como estava, e qualquer deploy do gestor
  quebraria ao procurar `excecoes`. **Nada de P1 a P3 acrescentou migration**,
  então a fila continua sendo 0010 e 0011

### A decisão de `chamadas_ao_modelo` (16/10) — não re-derive

A pergunta não era "vale a tabela agora?". Era **"a P3 é a tela ou é o
custo?"**, e são coisas diferentes:

- **Uma chamada ao modelo não é uma intenção.** O agente de conversa chama o
  modelo em toda mensagem e quase nunca emite ação nenhuma. `/atividade` está
  desenhada sobre intenção com desfecho; uma tabela de chamadas daria custo,
  latência e taxa de erro — útil, e outra tela
- **A intenção já está gravada**, em `planos_estrategicos`,
  `propostas_de_campanha` com `campanhas`, e nas `excecoes` de tipo `agente_*`.
  `atividadeDosAgentes` deriva dali. Tabela nova seria uma quarta cópia de
  estado para manter em dia
- **`chamadas_ao_modelo` fica para depois do lançamento.** O custo por conta não
  tem consumidor com 1–5 clientes, e sai por SQL das colunas de token que
  `conversa_mensagens` e `planos_estrategicos` já têm. O que se perde ao adiar é
  o histórico de latência e custo deste período: `packages/db/src/agente.ts`
  continua descartando `milissegundos` e `custoEmDolar`. **A versão barata disso
  é duas colunas anuláveis nessas duas tabelas** — não uma tabela nova

### O que P1–P3 descobriram, e vale saber antes de mexer

- **`bloqueada` não tem fonte, e nenhuma tabela conserta.** O worker **não
  chama** `avaliar()` de `@marketize/core/autonomia` — o `avaliarPedido` que ele
  usa (`apps/worker/src/campanha.ts:277`) confere especificação de campanha, não
  política. O motor só é chamado em três lugares, todos no app gestor, todos
  para ação de operador. Até a Fase 7/8 pôr o motor no caminho do agente, o
  desfecho fica vazio — e `/atividade` diz isso em vez de fingir

- **`operador.listou_contas` é metade da trilha, e é decisão sua.** O layout do
  gestor chama `contas()` em toda navegação para montar o seletor do menu, e
  `listarContas` audita. Resultado: uma linha "Abriu a carteira · Todas as
  contas" por página aberta. O `cache()` do React já juntou as duplicatas da
  mesma requisição, e o resto é a pergunta de desenho: **a leitura da moldura é
  um acesso?** Se não for, o caminho é `listarContas` deixar de auditar e as
  telas auditarem por si — mas isso contraria o que está escrito em
  `carteira.ts` e em `layout.tsx`, então não mexi

- **O banco tem mais `check` do que o ponto de retomada listava.** Além dos
  três já registrados: `excecao_fechada_tem_quando` (fechada exige
  `resolvida_por` e `resolvida_em`, o que torna o operador com exceção fechada
  **impossível de apagar** — a FK é `no action`), `plano_pronto_tem_conteudo`
  (plano fora de `escrevendo`/`falhou` exige `resumo` **e** `secoes`) e o índice
  `propostas_uma_pendente_por_conta`. Os três estão certos; foram os testes que
  tentaram estados que o produto não alcança

- **`carregarConta` não busca mais os cinco conjuntos.** Cada aba busca o que
  mostra. Com fixture o eager-load era de graça; com banco, abrir a aba de
  conversa gravava que alguém abriu a trilha da conta. **Trilha que registra
  leitura que não houve é pior que trilha incompleta** — ela afirma o falso

- **Guarda que não cai sozinha numa provocação é guarda dobrada.** Aconteceu
  três vezes: o par `isNotNull` no SQL mais o estreitamento de tipo em
  JavaScript. Onde o par era observável, o teste foi reescrito para separá-los
  (`e a linha sem conta não ocupa vaga do limite`); onde não era, ficou
  comentado no código para ninguém apagar "a redundância"

### Armadilhas que já custaram tempo — não repita

- **`sql` cru com parâmetro `Date` não liga pelo driver.** Pegou três vezes, e
  sempre em tempo de execução: o `tsc` não vê. Use os operadores do Drizzle
  (`gt`, `lte`, `inArray`)
- **`conexao.json(...)` em teste não liga.** Use literal `'{"a":1}'::jsonb`
- **Função exportada de módulo `'use client'` não pode ser chamada do
  servidor.** O `tsc` passa e o erro só aparece no navegador. Formatação pura
  vai para módulo neutro — foi o caso de `idadeLegivel`
- **`ProvedorDeAvisos` tem de envolver a moldura, não só o conteúdo**, senão o
  `KillSwitch` não consegue avisar o que fez
- **O banco tem três `check` que defendem o desenho** e que vão recusar o
  atalho: `paga_tem_data` (cobrança paga precisa de `pago_em`),
  `cliente_tem_documento` (cliente sem CPF/CNPJ não existe — ADR-0014) e
  `telefone_em_e164`. Os três estão certos; o código é que estava errado
- **`git add -u` arrasta trabalho de outra sessão.** Há duas frentes commitando
  nesta branch. Encene arquivo por arquivo

### O ambiente, como ficou

- `pnpm dev:completo` sobe portal (`3000`), painel (`3001`) e Postgres local
  persistente em `.dev/banco`, na porta `54330`. As migrations 0010 e 0011 já
  estão aplicadas **lá**
- Operador de desenvolvimento provisionado: credencial em
  `.dev/operador-de-desenvolvimento.txt` (pasta ignorada pelo git). Papel
  `admin`, que é o necessário para as ações de dinheiro
- O banco local tem duas exceções de teste abertas e uma conversa semeada na
  Padaria Souza. São dado de desenvolvimento; `--limpar` zera

### Como esta casa verifica

Teste que nunca falhou não está verificado. **Toda guarda nova é provocada**:
quebra-se a guarda, confirma-se que o teste *certo* cai, restaura-se. Foram 30
provocações nesta sessão, e duas delas acharam furos reais que a leitura do
código não acharia. As telas do app cliente e do gestor se verificam **em
navegador contra o Postgres local** — nenhum dos dois apps tem suíte de testes.

---

## Painel do gestor maduro — plano de 16/10/2026

Plano inteiro em `tasks/plan.md`: contexto, o que reusar, riscos e a verificação
de ponta a ponta. Aqui fica só a lista, para marcar.

**A frente D — ⌘K, busca em `/contas`, barra de saúde da conta — ficou de fora
por decisão de escopo.** Não é esquecimento: é o próximo lote.

### Frente A — só dado real

- [x] **A1** `/usuarios` real: operadores do banco, provisionar, bloquear — `85de772`
- [x] **A2** `/contas/[id]/contexto` sobre o briefing que existe (8 campos, versionado)
- [x] **A3** Números reais na conta e na carteira — mata `_dados/campanhas.ts`
- [x] **A4** Apagar `_dev/` e pôr o portão de lint contra fixtures no gestor

- [x] ✅ **Checkpoint A** — portões verdes; só `_dados/cursos.ts` ainda lê fixture, com exceção nomeada no lint que a F2 remove

### Frente B — os controles que a Fase 9 cobra

- [ ] **B1** `/contas/[id]/autonomia` passa a controlar `controles_da_conta`
- [ ] **B2** `/autonomia` global mostra o estado real
- [ ] **B3** Bloquear usuário tira o acesso e pausa as campanhas

- [ ] ✅ **Checkpoint B** — os três critérios da Fase 9 conferidos um a um

### Frente C — os jobs que faltam

- [ ] **C1** `/financeiro`: taxa do ciclo, cobranças abertas, créditos a vencer
- [ ] **C2** Saúde das conexões Meta, antes de o token quebrar a campanha
- [ ] **C3** Fila filtrável por conta, tipo e idade

- [ ] ✅ **Checkpoint C** — total de `/financeiro` conferido contra SQL

### Frente F — cursos (antecipa a Fase 10)

- [ ] **F1** Migration 0012: `cursos`, `modulos`, `aulas`, `progresso_do_aluno`
- [ ] **F2** O editor do gestor passa a salvar
- [ ] **F3** O app do cliente lê o catálogo real

- [ ] ✅ **Checkpoint F** — **a 0012 entra na fila da P4**, que hoje é só 0010 e 0011
