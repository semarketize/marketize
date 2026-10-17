# Painel do gestor: maduro, completo e só com dado real

## Contexto

O painel ganhou dado real em três frentes nos últimos dias (`/`, auditoria,
histórico de conta, atividade dos agentes). O que sobrou é o que impede chamá-lo
de software comercial:

1. **Quatro módulos ainda leem `@marketize/fixtures`** — `cursos`, `negocio`,
   `operadores`, `campanhas` — e a barra de andaime `_dev` ("Estado da tela:
   Com dados · Vazio · Carregando · Erro") aparece em **toda** tela.
2. **Colunas que dizem `—` para toda conta.** `feeAplicado` e `faixaDeFee` em
   `/contas` são o literal `SEM_DADO`. Placeholder é dado demonstrativo com
   outro nome.
3. **Três critérios de aceite da Fase 9 do ROADMAP não estão cumpridos**:
   `autonomy_policy` configurável por conta, bloqueio de usuário que pausa
   campanhas, e fila filtrável. O motor (`@marketize/core/autonomia`) e as
   funções de banco (`definirControlesDaConta`) existem e estão testados contra
   Postgres real — falta a tela.
4. **O modelo de negócio não tem tela.** A Marketize monetiza por taxa de
   gestão e o painel não responde "quanto entrou no ciclo", "quem está devendo",
   "que crédito vence". Tudo existe em `cobrancas`, `creditos_de_verba` e
   `clientes_no_provedor`, com grant de operador desde as migrations 0003 e 0008.
5. **`/contas/[id]/contexto` mostra campos que não existem.** Ela renderiza
   `Marca` (tomDeVoz, site, logo, instagram) e `Oferta` (preço, imagem) — nada
   disso é coletado. O briefing real tem 8 campos e é versionado (RF-08).

Resultado pretendido: um operador abre o painel e tudo que lê é verdade, as
ações que a Fase 9 promete existem, e o dinheiro da empresa tem onde ser visto.

## Decisões tomadas (16/10)

- **Cursos ganham tabelas agora** — antecipa a Fase 10. Ver o aviso de alcance
  abaixo.
- **Frentes A, B e C entram.** A frente D (⌘K, busca em `/contas`, barra de
  saúde da conta) fica para depois. A higiene mínima que A–C exigem — a entrada
  de Financeiro no menu, e as colunas de `/contas` deixando de dizer `—` — entra
  junto, porque é parte de "só dado real", não de polimento.

### Aviso de alcance sobre cursos

A opção escolhida falava em duas tabelas. **São quatro**, e o app do cliente
entra junto:

- A hierarquia é **curso → módulo → aula** (`Curso.modulos[]` em
  `packages/core/src/dominio/tipos.ts:286`), que é o critério "Hierarquia módulo
  → curso → aula" da Fase 10. São três tabelas.
- O cliente tem `/aprender` com barra de progresso (`MedidorDoCurso`,
  `ProgressoDoAluno`). Se o gestor publicar num banco que o cliente não lê,
  publicar não faz nada; se o cliente ler o catálogo real com progresso de
  fixture, os ids não casam. A quarta tabela — `progresso_do_aluno` — é o que
  evita deixar uma mentira de cada lado.

Isto é **a Fase 10 inteira**, e é maior que A+B+C somadas do lado do gestor. Por
isso ela é a última frente do plano, com checkpoint próprio: se crescer, dá para
parar depois de A–C com o painel já coerente.

## Arquitetura: o que reusar, e o que é novo

**Reusar (existe e está testado contra Postgres real):**

| Preciso de | Já existe |
|---|---|
| Controles por conta | `definirControlesDaConta`, `controlesDaContaDe` (`packages/db/src/campanhas.ts:232`) |
| Decidir se o operador pode | `avaliar()` (`packages/core/src/autonomia/index.ts:195`) |
| Provisionar e bloquear operador | `provisionarOperador`, `trocarSenhaDeOperador` (`packages/db/src/operadores.ts:156`) |
| Ciclo de taxa de uma conta | `estadoDoCiclo` (`packages/db/src/pagamento.ts:807`) |
| Campanhas reais de uma conta | `campanhasParaOperador` (`packages/db/src/intervencao.ts:66`) |
| Briefing versionado | `contextos_do_negocio` + `briefingDe` (`packages/core/src/briefing`) |
| Conexão Meta de uma conta | `conexaoNoPainel` (`packages/db/src/intervencao.ts:419`) |
| Nomear contas sem auditar | `nomesDasContas` (`packages/db/src/carteira.ts`) |
| Escrita + auditoria atômicas | o padrão de `definirControlesDaConta` |

**Novo em `packages/db`:** agregados de carteira (financeiro, saúde das
conexões), leitura de operadores, leitura do briefing para operador, e o módulo
de cursos. Cada função nova de leitura de dado de cliente **audita com ação
própria**, como `operador.leu_trilha` e `operador.leu_excecoes_da_conta`.

**Migrations:** uma só, a **0012**, e só por causa de cursos. As frentes A, B e C
não precisam de nenhuma — todos os grants já existem.

## Convenções que o plano respeita

- Toda escrita de operador exige **motivo escrito**; dinheiro e irreversível
  exigem `admin`, conferido no motor **e** em `packages/db` (`exigirAdmin`).
- Escrita e `audit_log` **na mesma transação**, sempre.
- Leitura que compõe a mesma tela não audita de novo; conteúdo de cliente audita
  com ação própria.
- `packages/fixtures` é andaime: **nenhum código de produção importa de lá**.
- Toda guarda nova é **provocada** — quebra, confirma que o teste certo cai,
  restaura.
- As telas se verificam **em navegador contra o Postgres local**
  (`pnpm dev:completo`, credencial em `.dev/operador-de-desenvolvimento.txt`).

---

## Frente A — Só dado real

### A1. `/usuarios` real: quem tem acesso, e quem perde

**Descrição:** `/usuarios` lê `OPERADORES` de fixture. Passa a ler `users` com
papel `operador`/`admin`, junto de `credenciais_de_operador` (último acesso,
tentativas, bloqueio), e ganha as duas ações que faltam: provisionar um operador
novo e bloquear/desbloquear um existente.

**Critérios de aceite:**
- [ ] A lista vem de `users` + `credenciais_de_operador`; nenhum import de fixture
- [ ] Provisionar gera senha forte, mostra **uma vez**, e grava `operador.provisionado`
- [ ] Bloquear e desbloquear gravam `usuario.bloqueado` / `usuario.desbloqueado`
- [ ] Só `admin` provisiona e bloqueia — conferido no motor **e** em `packages/db`
- [ ] Operador bloqueado não entra, mesmo com cookie válido

**Verificação:** `pnpm --filter @marketize/db test`, provocações sobre o gate de
`admin` e sobre o bloqueio; no navegador, provisionar e tentar entrar.

**Dependências:** nenhuma · **Arquivos:** `packages/db/src/equipe.ts` (novo),
`apps/gestor/app/_dados/operadores.ts`, `(app)/usuarios/page.tsx` + ações ·
**Tamanho:** M

### A2. `/contas/[id]/contexto` sobre o briefing que existe

**Descrição:** a tela renderiza `Marca` e `Oferta`, tipos que o agente nunca
preenche. Redesenhar sobre o que existe: os 8 campos do `Briefing`, **com
versões** (`contextos_do_negocio` é versionado por RF-08), o que ainda falta
coletar, e o plano estratégico mais recente com estado.

**Critérios de aceite:**
- [ ] Mostra os 8 campos do briefing, marcando os nulos como "o agente ainda não perguntou"
- [ ] Mostra a versão corrente e o histórico — "o que mudou desde a versão anterior"
- [ ] Mostra o plano estratégico mais recente com estado e resumo
- [ ] Conta sem briefing mostra vazio honesto, não erro
- [ ] A leitura audita com ação própria (é o que o cliente escreveu)

**Verificação:** teste de banco com conta sem briefing, com uma versão e com
três; navegador na Padaria Souza e numa conta nova.

**Dependências:** nenhuma · **Arquivos:** `packages/db/src/briefing-no-painel.ts`
(novo), `apps/gestor/app/_dados/negocio.ts`, `(app)/contas/[id]/contexto/page.tsx`
· **Tamanho:** M

### A3. Números reais na conta e na carteira

**Descrição:** a visão geral da conta mostra `—` em verba, taxa e faixa, e conta
campanhas de fixture; `/contas` repete os mesmos `—` em toda linha. Ligar
`estadoDoCiclo` e `campanhasParaOperador`, e matar `_dados/campanhas.ts`.

**Critérios de aceite:**
- [ ] Verba declarada, taxa paga no ciclo e faixa vêm de `estadoDoCiclo`
- [ ] "Campanhas ativas" conta campanhas reais, não fixture
- [ ] `/contas` mostra os mesmos números por linha, numa consulta só (sem N+1)
- [ ] Conta sem ciclo mostra vazio honesto — `—` aí é verdade, não placeholder
- [ ] `apps/gestor/app/_dados/campanhas.ts` deixa de existir

**Verificação:** teste de banco com conta sem ciclo, com ciclo e com crédito;
navegador comparando `/contas` com `/contas/[id]`.

**Dependências:** nenhuma · **Arquivos:** `packages/db/src/carteira.ts`,
`apps/gestor/app/_dados/contas.ts`, `(app)/contas/page.tsx`,
`(app)/contas/[id]/page.tsx` · **Tamanho:** M

### A4. O andaime sai, e o portão impede que volte

**Descrição:** apagar `_dev/` (a barra "Estado da tela" em toda rota), tirar
`@marketize/fixtures` do `next.config.ts` do gestor, e acrescentar regra de lint
que **quebra o build** se alguém importar fixtures em `apps/gestor`. É a mesma
camada dupla de `server-only` em `_dados/`.

**Critérios de aceite:**
- [ ] `grep -r "@marketize/fixtures" apps/gestor` não devolve nada
- [ ] `grep -r "_dev" apps/gestor/app` não devolve nada
- [ ] Um import de fixture em `apps/gestor` faz `pnpm lint` falhar — **provocado**
- [ ] As telas que usavam `lerEstado` continuam com vazio, carregando e erro reais

**Verificação:** `pnpm lint` com a provocação; navegador em cada rota do painel
conferindo que nada quebrou com a barra fora.

**Dependências:** A1, A2, A3 (e F1, se cursos entrar antes) · **Arquivos:**
`eslint.config.mjs`, `apps/gestor/next.config.ts`, remoção de `app/_dev/**` ·
**Tamanho:** S

### ✅ Checkpoint A
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test` verdes
- [ ] Nenhum import de fixture em `apps/gestor`, provado pelo lint
- [ ] As 14 rotas do painel abertas em navegador, sem `—` de placeholder
- [ ] Revisar comigo antes de seguir

---

## Frente B — Os controles que a Fase 9 cobra

### B1. `/contas/[id]/autonomia` passa a controlar

**Descrição:** hoje é página de texto — não lê nem escreve nada. Passa a mostrar
e mudar `controles_da_conta`: criação automática de campanha, isenção de taxa e
escrita pausada nesta conta. Toda mudança exige motivo escrito; isenção de taxa
é dinheiro, logo exige `admin`.

**Critérios de aceite:**
- [ ] Mostra o estado real da conta e o default global ao lado
- [ ] Mudar exige motivo escrito; sem ele o motor recusa e a tela diz por quê
- [ ] Isenção de taxa exige `admin`, conferido no motor **e** em `packages/db`
- [ ] A tela **não oferece** `alterar_publico` e `trocar_criativo` como automáticos (ADR-0010)
- [ ] Toda mudança grava `controles_da_conta.alterados` na mesma transação

**Verificação:** provocações — operador tentando isentar, motivo vazio, política
adulterada pedindo automático no que não pode; navegador com os dois papéis.

**Dependências:** nenhuma · **Arquivos:** `apps/gestor/app/_dados/controles.ts`,
`(app)/contas/[id]/autonomia/page.tsx` + componente de cliente · **Tamanho:** M

### B2. `/autonomia` global mostra o que está valendo

**Descrição:** deixa de ser explicador e passa a mostrar o estado: o interruptor
geral com motivo e quem mexeu, quantas contas estão isentas ou pausadas, e quais
— com link para cada uma. O texto que explica a política continua, embaixo.

**Critérios de aceite:**
- [ ] Mostra o interruptor geral com motivo, autor e quando
- [ ] Lista as contas com controle fora do padrão, com link
- [ ] Soltar o interruptor exige `admin`; pausar é de qualquer operador
- [ ] Conta nenhuma fora do padrão mostra vazio honesto

**Verificação:** teste de banco sobre o agregado; navegador com uma conta isenta.

**Dependências:** B1 · **Arquivos:** `packages/db/src/operacao.ts`,
`apps/gestor/app/_dados/controles.ts`, `(app)/autonomia/page.tsx` · **Tamanho:** S

### B3. Bloquear usuário tira o acesso e para as campanhas

**Descrição:** critério da Fase 9 sem implementação. Bloquear marca
`users.bloqueado_em`, derruba a sessão na próxima requisição (`sessaoBloqueada`
já existe) e **pausa as campanhas no ar** — na Meta antes do banco, como manda a
decisão 5 do painel.

**Critérios de aceite:**
- [ ] Bloquear grava `usuario.bloqueado` com motivo, e exige `admin`
- [ ] As campanhas no ar da conta vão para `pausada` **depois** de a Meta aceitar
- [ ] Meta recusando deixa a campanha como estava e abre exceção — não mente
- [ ] Desbloquear **não** retoma campanhas sozinho; a tela diz isso

**Verificação:** teste com Meta simulada aceitando e recusando; provocação
gravando antes da Meta.

**Dependências:** A1 · **Arquivos:** `packages/db/src/intervencao.ts`,
`apps/gestor/app/_dados/operadores.ts`, `(app)/usuarios/*` · **Tamanho:** M

### ✅ Checkpoint B
- [ ] Portões verdes; provocações registradas
- [ ] Os três critérios da Fase 9 conferidos um a um contra o ROADMAP
- [ ] Revisar comigo antes de seguir

---

## Frente C — Os jobs que faltam

### C1. `/financeiro`: o dinheiro da empresa

**Descrição:** a Marketize monetiza por taxa de gestão e o painel não tem onde
ver isso. Tela nova com o ciclo corrente: taxa faturada, cobranças abertas com
idade, verba sem taxa a vencer, e o acumulado por conta. Tudo dos dados que já
existem.

**Critérios de aceite:**
- [ ] Taxa faturada no ciclo, cobranças abertas e créditos a vencer, da carteira inteira
- [ ] Por conta, com link, ordenado pelo que cobra atenção (cobrança vencendo primeiro)
- [ ] Dinheiro em centavos inteiros, `tabular-nums`, com `R$` e duas casas
- [ ] A leitura audita — é dado de cliente de todas as contas
- [ ] Ciclo sem movimento mostra vazio honesto, nunca exemplo

**Verificação:** teste de banco com cobrança paga, aberta e vencida, e com
crédito dentro e fora da validade; navegador conferindo o total contra SQL.

**Dependências:** A3 · **Arquivos:** `packages/db/src/financeiro.ts` (novo),
`apps/gestor/app/_dados/financeiro.ts` (novo), `(app)/financeiro/page.tsx` (novo),
`(app)/Menu.tsx` · **Tamanho:** M

### C2. Saúde das conexões antes de quebrar

**Descrição:** hoje token vencido só aparece quando já virou exceção — ou seja,
quando a campanha já parou. Bloco na `/` e seção em `/financeiro`… não: bloco na
`/` com as conexões Meta vencendo nos próximos 14 dias, e as já vencidas.

**Critérios de aceite:**
- [ ] Lista as contas com token vencendo em 14 dias e as vencidas, com link
- [ ] Ordena pela que vence antes
- [ ] Conta sem conexão não aparece como problema — ela ainda não ativou
- [ ] Nenhuma conexão em risco não desenha o bloco

**Verificação:** teste com token vencendo hoje, em 13 dias, em 30 e já vencido.

**Dependências:** nenhuma · **Arquivos:** `packages/db/src/carteira.ts`,
`apps/gestor/app/_dados/contas.ts`, `(app)/page.tsx` · **Tamanho:** S

### C3. Fila filtrável por conta, tipo e idade

**Descrição:** critério da Fase 9. A fila da `/` traz tudo; com volume, achar o
que importa é rolar. Filtros por link, em componente de servidor, como os de
`/auditoria`.

**Critérios de aceite:**
- [ ] Filtra por conta, por tipo de exceção e por idade (tudo · > 4h · > 1 dia)
- [ ] Os filtros são link, sobrevivem à recarga e são compartilháveis
- [ ] As opções saem da própria fila — só oferece o que tem resultado
- [ ] Filtro sem resultado explica e oferece a volta

**Verificação:** teste de banco sobre cada recorte; navegador com fila cheia.

**Dependências:** nenhuma · **Arquivos:** `packages/db/src/operacao.ts`,
`apps/gestor/app/_dados/excecoes.ts`, `(app)/page.tsx`, componente de filtros ·
**Tamanho:** M

### ✅ Checkpoint C
- [ ] Portões verdes; total de `/financeiro` conferido contra SQL no banco local
- [ ] Revisar comigo antes de seguir para cursos

---

## Frente F — Cursos (antecipa a Fase 10)

### F1. Migration 0012: o catálogo e o progresso

**Descrição:** `cursos`, `modulos`, `aulas` e `progresso_do_aluno`. Catálogo é
global (sem `account_id`); progresso é por usuário e **tem** `account_id`, logo
exige política de RLS — `pnpm db:check-rls` quebra o CI sem ela.

**Critérios de aceite:**
- [ ] Quatro tabelas, com `check` de estado e unicidade de slug onde a URL exige
- [ ] Cliente lê só publicado; operador lê tudo; só operador escreve catálogo
- [ ] `progresso_do_aluno` isolado por conta, provado com duas contas
- [ ] `pnpm db:check-rls` passa
- [ ] Rascunho **não** vaza para o app do cliente — provocado

**Verificação:** `pnpm --filter @marketize/db test`, `pnpm db:check-rls`,
provocação tentando ler rascunho como cliente.

**Dependências:** nenhuma · **Arquivos:** `packages/db/migrations/0012_cursos.sql`,
`packages/db/src/schema/cursos.ts`, `packages/db/src/cursos.ts`,
`packages/db/test/cursos.test.ts` · **Tamanho:** L — **se passar de 5 arquivos,
quebro em 0012 + módulo de leitura + módulo de escrita**

### F2. O editor do gestor passa a salvar

**Descrição:** `/cursos` e o editor de aula passam a persistir. Publicar e
despublicar são ações com rastro.

**Critérios de aceite:**
- [ ] Criar, editar, reordenar e publicar persistem e sobrevivem à recarga
- [ ] Publicar e despublicar gravam em `audit_log`
- [ ] Slug duplicado é recusado com mensagem, não com SQLSTATE
- [ ] `apps/gestor/app/_dados/cursos.ts` não importa fixture

**Verificação:** navegador — criar curso, módulo e aula, recarregar, conferir.

**Dependências:** F1 · **Arquivos:** `apps/gestor/app/_dados/cursos.ts`,
`(app)/cursos/**` · **Tamanho:** M

### F3. O cliente lê o catálogo real

**Descrição:** sem isto, publicar no gestor não faz nada. `/aprender` passa a ler
o catálogo publicado e o progresso do aluno.

**Critérios de aceite:**
- [ ] `/aprender` lista só o publicado, do banco
- [ ] Progresso por aula e por usuário persiste
- [ ] Conteúdo respeita bloqueio de usuário (critério da Fase 10)
- [ ] Nenhuma query administrativa no bundle do cliente

**Verificação:** navegador nos dois apps — publicar no gestor, abrir no cliente.

**Dependências:** F1, F2 · **Arquivos:** `apps/cliente/app/_dados/cursos.ts`,
`(app)/aprender/**` · **Tamanho:** M

### ✅ Checkpoint F
- [ ] Portões verdes · `pnpm db:check-rls` passa
- [ ] Publicar no gestor aparece no cliente, conferido nos dois navegadores
- [ ] **A 0012 entra na fila da P4** — avisar o Marco, que aplica em produção

---

## Riscos

| Risco | Impacto | Mitigação |
|---|---|---|
| Cursos é a Fase 10 inteira e pode estourar | Alto | Última frente, checkpoint próprio; A–C já deixam o painel coerente se parar antes |
| A 0012 soma à fila de produção (hoje só 0010 e 0011) | Médio | Nenhuma outra tarefa precisa de migration; a 0012 vai sozinha e por último |
| Bloquear usuário pausa campanha na Meta — rede falha | Alto | Meta antes do banco; recusa deixa como estava e abre exceção |
| Agregados de carteira viram N+1 | Médio | Uma consulta por tela, como `carteira()` já faz; teste com 3 contas conferindo contagem de queries |
| Outra sessão commitando na mesma branch | Médio | Encenar arquivo por arquivo, nunca `git add -u` |
| Senha de operador aparecendo em log ou tela duas vezes | Alto | Gerada no servidor, mostrada uma vez, nunca em `audit_log` nem em `console` |

## Verificação de ponta a ponta

1. `pnpm typecheck` · `pnpm lint` · `pnpm format:check` · `pnpm test` verdes
2. `pnpm db:check-rls` passa (vale a partir da F1)
3. `grep -rn "@marketize/fixtures" apps/gestor` **vazio**, e o lint quebra se voltar
4. `pnpm dev:completo` e, em navegador com o operador de desenvolvimento:
   percorrer as 15 rotas do painel; conferir que nenhum número é placeholder;
   provisionar um operador e entrar com ele; isentar uma conta de taxa com o
   papel errado e ver a recusa; conferir o total de `/financeiro` contra SQL
5. Toda guarda nova **provocada**: quebra, o teste certo cai, restaura

## Uma nota de ordem

Entre a A4 (o lint proíbe fixtures no gestor) e a F2 (o editor salva), `/cursos`
fica lendo fixture com a regra já de pé. Mantenho a ordem A → B → C → F, porque
é ela que permite parar depois da C com o painel coerente, e a A4 declara
`app/(app)/cursos` como **exceção nomeada** no lint — com a remoção dessa
exceção virando critério de aceite da F2. Exceção com data de validade escrita
é melhor que inverter a ordem e perder o ponto de parada.
