-- 0003 — Pagamento: o pedido, a cobrança e a idempotência do webhook.
--
-- O ADR-0009 fixou que a taxa é **pré-paga sobre a verba declarada**, cobrada
-- integralmente antes de a campanha subir. O ADR-0018 tirou disso a
-- consequência de schema: para o agente poder ler "isto já está pago" e subir
-- a campanha sem cobrar de novo, o pedido e a cobrança precisam existir antes
-- da campanha — e a campanha ainda não existe como tabela.
--
-- **Por que o pedido é uma tabela, e não um campo na campanha.** A sequência
-- do ADR-0009 §2 é: declara → paga → grava o teto na Meta → lê de volta → só
-- então a campanha sobe. Entre o primeiro e o último passo existe algo que o
-- cliente pediu e pagou, e que ainda não é campanha. Sem lugar para isso, o
-- dinheiro entra e a intenção se perde na conversa.
--
-- A ordem repete a do 0001 e do 0002: tabelas, e só então grants e políticas.
-- Nenhuma tabela com dado de cliente existe sem a política que a protege.

-- ---------------------------------------------------------------------------
-- 1. O pedido de campanha
-- ---------------------------------------------------------------------------

create table if not exists public.pedidos_de_campanha (
  id              uuid primary key default gen_random_uuid(),
  account_id      uuid not null references public.accounts (id) on delete cascade,

  -- O nome da campanha do plano de mídia, ou nulo quando a pessoa escolheu
  -- "outra coisa" e descreveu no briefing.
  plano           text,

  -- A verba que o cliente declarou. É a base da taxa (ADR-0009 §1), e é ela
  -- que vira teto gravado na plataforma e lido de volta antes de subir.
  verba_declarada numeric(14,2) not null check (verba_declarada > 0),

  -- O que o wizard compôs: o que anunciar, observações. Vai inteiro para o
  -- agente. `jsonb` porque a forma deste conteúdo é do agente, não do banco —
  -- colunas aqui seriam o formulário que o ADR-0013 tirou, com schema.
  briefing        jsonb not null default '{}'::jsonb,

  estado          text not null default 'aguardando_pagamento'
    check (estado in ('aguardando_pagamento', 'pago', 'no_ar', 'cancelado', 'reembolsado')),

  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);

create index if not exists pedidos_de_campanha_account_id
  on public.pedidos_de_campanha (account_id);
create index if not exists pedidos_de_campanha_estado
  on public.pedidos_de_campanha (estado);

comment on table public.pedidos_de_campanha is
  'O que o cliente pediu e pagou, antes de existir campanha (ADR-0018).';

-- ---------------------------------------------------------------------------
-- 2. A cobrança
-- ---------------------------------------------------------------------------

create table if not exists public.cobrancas (
  id                 uuid primary key default gen_random_uuid(),
  account_id         uuid not null references public.accounts (id) on delete cascade,
  pedido_id          uuid not null references public.pedidos_de_campanha (id) on delete cascade,

  -- O handle que o agente usa para reencontrar esta cobrança, e que na fase do
  -- cartão vira o link que ele manda. 32 bytes de CSPRNG em base64url.
  --
  -- **Não é link mágico.** Não troca por sessão, não vive em `links_magicos` e
  -- não ganha finalidade no enum de lá. São credenciais diferentes com a mesma
  -- forma, e confundir as duas é como se perde a regra de uso único — um link
  -- de entrar queimado não pode ser o mesmo objeto que uma referência de
  -- cobrança, que é lida várias vezes enquanto a pessoa paga.
  referencia_publica text not null unique,

  -- O ciclo a que esta cobrança pertence, sempre o primeiro dia do mês. A
  -- faixa é pelo acumulado do ciclo e nunca pela campanha isolada (ADR-0009
  -- §3), então a competência é parte da identidade da cobrança.
  competencia        date not null,

  -- O que foi cobrado. **Calculado no servidor**, nunca recebido do
  -- formulário: se o valor pudesse vir do cliente, o modelo inteiro seria
  -- contornável por quem abre o DevTools.
  valor              numeric(14,2) not null check (valor >= 0),

  -- A faixa aplicada, **gravada e não recalculada na leitura**. A faixa
  -- retroativa do ADR-0009 §3 melhora dentro do ciclo, então recalcular depois
  -- daria resposta diferente conforme o momento da consulta — e a memória de
  -- cálculo que a tela mostra passaria a discordar do que foi cobrado.
  pontos_base        integer check (pontos_base is null or pontos_base between 0 and 10000),

  -- Quanto desta cobrança saiu do crédito de verba. Gravado pela mesma razão:
  -- o crédito é consumido antes de qualquer cobrança nova (invariante), e
  -- quanto entrou aqui é o que prova que a ordem foi respeitada.
  saldo_consumido    numeric(14,2) not null default 0 check (saldo_consumido >= 0),

  -- Só PIX no MVP (ADR-0018). A coluna existe para o cartão entrar sem
  -- migration de dados, e o `check` é o que impede alguém gravar 'cartao'
  -- antes de haver enquadramento de PCI decidido.
  meio               text not null default 'pix' check (meio in ('pix')),

  estado             text not null default 'aberta'
    check (estado in ('aberta', 'paga', 'vencida', 'cancelada', 'reembolsada')),

  -- O id no Asaas. `unique` porque uma cobrança nossa é uma cobrança lá, e
  -- duas linhas apontando para o mesmo pagamento é dobrar dinheiro recebido.
  id_no_provedor     text unique,

  vence_em           timestamptz not null,
  pago_em            timestamptz,
  -- Quando o lembrete do minuto 20 foi mandado. Nulo é "ainda não", e é o que
  -- impede o cron remandar a cada passada.
  lembrada_em        timestamptz,

  criado_em          timestamptz not null default now(),

  -- Pago sem data de pagamento quebra a janela de leitura de 15 minutos do
  -- ADR-0018: `proximoPasso` não sabe de quando contar, e a referência ficaria
  -- legível para sempre.
  constraint paga_tem_data check (estado <> 'paga' or pago_em is not null)
);

create index if not exists cobrancas_account_id        on public.cobrancas (account_id);
create index if not exists cobrancas_pedido_id         on public.cobrancas (pedido_id);
create index if not exists cobrancas_competencia       on public.cobrancas (account_id, competencia);
-- O cron procura por cobrança aberta vencendo. Sem este índice, a varredura
-- lê a tabela que mais cresce por cliente ativo.
create index if not exists cobrancas_abertas_por_prazo on public.cobrancas (vence_em)
  where estado = 'aberta';

comment on table public.cobrancas is
  'A taxa de gestão cobrada. Valor calculado no servidor, faixa gravada (ADR-0009, ADR-0018).';
comment on column public.cobrancas.referencia_publica is
  'Credencial bearer de uma cobrança só. Não é link mágico e não troca por sessão.';

-- ---------------------------------------------------------------------------
-- 3. Idempotência do webhook de pagamento
-- ---------------------------------------------------------------------------
-- Mesma forma de `whatsapp_mensagens` no 0002, e pela mesma razão: o provedor
-- reentrega quando não recebe 200 a tempo, e o invariante diz que todo webhook
-- é idempotente. **A garantia mora no `primary key`**, não num `if` em
-- memória: em Workers cada instância tem a sua memória, e lá o `if` deixa de
-- contar sem ninguém perceber.

create table if not exists public.webhook_eventos (
  provedor      text not null,
  id_do_evento  text not null,
  recebido_em   timestamptz not null default now(),
  processado_em timestamptz,
  payload       jsonb,
  primary key (provedor, id_do_evento)
);

comment on table public.webhook_eventos is
  'Eventos de pagamento já vistos. Existe para a reentrega não cobrar nem avisar duas vezes.';

-- ---------------------------------------------------------------------------
-- 4. RLS: habilitar, forçar, e política para cada papel que precisa
-- ---------------------------------------------------------------------------

alter table public.pedidos_de_campanha enable row level security;
alter table public.pedidos_de_campanha force  row level security;
alter table public.cobrancas           enable row level security;
alter table public.cobrancas           force  row level security;
alter table public.webhook_eventos     enable row level security;
alter table public.webhook_eventos     force  row level security;

-- pedidos_de_campanha --------------------------------------------------------
-- O cliente lê o que pediu, e não escreve: o pedido nasce de uma server action
-- que roda como `sistema` porque precisa criar pedido e cobrança na mesma
-- transação. Dar `insert` ao cliente aqui abriria o caminho de fabricar pedido
-- com verba declarada sem cobrança do lado.
grant select                         on public.pedidos_de_campanha to marketize_cliente;
grant select                         on public.pedidos_de_campanha to marketize_operador;
grant select, insert, update         on public.pedidos_de_campanha to marketize_sistema;

create policy pedidos_cliente_le on public.pedidos_de_campanha
  for select to marketize_cliente
  using (account_id = public.current_account_id());

create policy pedidos_operador_le on public.pedidos_de_campanha
  for select to marketize_operador
  using (true);

create policy pedidos_sistema on public.pedidos_de_campanha
  for all to marketize_sistema
  using (true) with check (true);

-- cobrancas ------------------------------------------------------------------
-- **O cliente não tem `update` aqui, e isso é o invariante em forma de grant.**
-- "Campanha só transiciona para `ativa` por webhook server-side; nenhum
-- caminho vindo do cliente" começa em não poder marcar a própria cobrança
-- como paga. Mesmo com a aplicação adulterada, o motor do banco recusa.
grant select                 on public.cobrancas to marketize_cliente;
grant select                 on public.cobrancas to marketize_operador;
grant select, insert, update on public.cobrancas to marketize_sistema;

create policy cobrancas_cliente_le on public.cobrancas
  for select to marketize_cliente
  using (account_id = public.current_account_id());

create policy cobrancas_operador_le on public.cobrancas
  for select to marketize_operador
  using (true);

create policy cobrancas_sistema on public.cobrancas
  for all to marketize_sistema
  using (true) with check (true);

-- webhook_eventos ------------------------------------------------------------
-- Sem grant para cliente: não é dado da conta dele. Sem grant de `delete` para
-- ninguém — apagar um evento processado é reabrir a porta da cobrança dobrada,
-- e a tabela cresce devagar o bastante para isso não ser problema.
grant select, insert, update on public.webhook_eventos to marketize_sistema;
grant select                 on public.webhook_eventos to marketize_operador;

create policy webhook_eventos_sistema on public.webhook_eventos
  for all to marketize_sistema
  using (true) with check (true);

create policy webhook_eventos_operador on public.webhook_eventos
  for select to marketize_operador
  using (true);
