-- 0008 — A cobrança da taxa na conversa (B11): ADR-0009, ADR-0018, ADR-0020.
--
-- Até aqui só a conta isenta subia campanha, porque o SIM não tinha onde
-- cobrar. Esta migration dá ao SIM o caminho do dinheiro:
--
--   SIM → a proposta espera o pagamento → pedido e cobrança ligados a ela
--       → PIX na conversa → webhook do Asaas confirma → a campanha sobe
--
-- Quatro peças, e nenhuma delas dá ao cliente um caminho para marcar nada
-- como pago: todas as escritas são do papel `sistema`.
--
-- A ordem repete a das anteriores: colunas e tabelas, e só então grants e
-- políticas. Nenhuma tabela com dado de cliente existe sem a política que a
-- protege.

-- ---------------------------------------------------------------------------
-- 1. A proposta espera o pagamento
-- ---------------------------------------------------------------------------
-- Entre o SIM e o webhook existe uma proposta que a pessoa aceitou e ainda não
-- pagou. Ela sai de `pendente` — senão um segundo SIM geraria uma segunda
-- cobrança — e não vira `aceita`, porque `aceita` é o que nasce junto com a
-- campanha. O índice de uma pendente por conta não a alcança: a pessoa pode
-- pedir outra proposta enquanto o PIX não cai.

alter table public.propostas_de_campanha
  drop constraint if exists propostas_de_campanha_estado_check;
alter table public.propostas_de_campanha
  add constraint propostas_de_campanha_estado_check
  check (estado in ('pendente', 'aguardando_pagamento', 'aceita', 'substituida', 'vencida'));

-- ---------------------------------------------------------------------------
-- 2. O pedido sabe de que proposta veio
-- ---------------------------------------------------------------------------
-- O pedido pago pelo SIM é o que o webhook usa para achar o que subir. Sem
-- esta ligação o dinheiro entra e a campanha fica esperando alguém lembrar
-- dela. `unique` porque uma proposta é paga uma vez: dois pedidos para a
-- mesma proposta é cobrar duas vezes a mesma campanha.

alter table public.pedidos_de_campanha
  add column if not exists proposta_id uuid unique
    references public.propostas_de_campanha (id);

-- ---------------------------------------------------------------------------
-- 3. A verba sem taxa que o ciclo gerou, guardada na cobrança
-- ---------------------------------------------------------------------------
-- `calcularCobranca` devolve o total de verba sem taxa que o ciclo já gerou
-- por melhora de faixa — o total, e não um incremento. Gravar o número na
-- cobrança é o que deixa a próxima cobrança do ciclo passar o valor de volta
-- e o crédito do ciclo ser apurado quando o pagamento confirma.

alter table public.cobrancas
  add column if not exists verba_gerada_no_ciclo numeric(14,2) not null default 0
    check (verba_gerada_no_ciclo >= 0);

-- ---------------------------------------------------------------------------
-- 4. O cliente no provedor, um por conta
-- ---------------------------------------------------------------------------
-- O Asaas não cria cobrança sem `customer`. Até aqui havia um só para o
-- sistema inteiro (`ASAAS_CLIENTE`), e com duas contas a segunda pagaria no
-- nome da primeira — no recibo, na nota e no extrato. Agora cada conta tem o
-- seu, criado no primeiro pagamento com o nome e o documento do cadastro.

create table if not exists public.clientes_no_provedor (
  account_id      uuid primary key references public.accounts (id) on delete cascade,
  provedor        text not null default 'asaas' check (provedor in ('asaas')),
  -- O `cus_…` do Asaas. `unique` porque dois negócios apontando para o mesmo
  -- cliente lá é o defeito que esta tabela existe para desfazer.
  id_no_provedor  text not null unique,
  criado_em       timestamptz not null default now()
);

comment on table public.clientes_no_provedor is
  'O cliente de cada conta no gateway de pagamento. Só o sistema escreve.';

-- ---------------------------------------------------------------------------
-- 5. A verba sem taxa, com validade
-- ---------------------------------------------------------------------------
-- O ADR-0009 §4: quando a faixa melhora no meio do ciclo, o que foi pago a
-- mais vira verba sem taxa, válida por 90 dias a partir da apuração, e
-- consumida **antes de qualquer cobrança nova** (invariante). Apuração é o
-- fim do ciclo — o total muda a cada cobrança do mês e só fecha quando o mês
-- fecha —, então a validade conta do primeiro dia do mês seguinte.
--
-- Uma linha por ciclo de origem. `consumido` cresce quando uma cobrança paga
-- de um ciclo posterior usa a verba, na ordem de quem vence primeiro.

create table if not exists public.creditos_de_verba (
  id                  uuid primary key default gen_random_uuid(),
  account_id          uuid not null references public.accounts (id) on delete cascade,
  competencia_origem  date not null,
  valor               numeric(14,2) not null check (valor >= 0),
  consumido           numeric(14,2) not null default 0 check (consumido >= 0),
  valido_ate          timestamptz not null,
  atualizado_em       timestamptz not null default now(),
  constraint consumo_nao_passa_do_valor check (consumido <= valor),
  constraint um_credito_por_ciclo unique (account_id, competencia_origem)
);

create index if not exists creditos_de_verba_account_id
  on public.creditos_de_verba (account_id);

comment on table public.creditos_de_verba is
  'Verba sem taxa por ciclo de origem, com validade de 90 dias (ADR-0009 §4).';

-- ---------------------------------------------------------------------------
-- 6. RLS
-- ---------------------------------------------------------------------------

alter table public.clientes_no_provedor enable row level security;
alter table public.clientes_no_provedor force  row level security;
alter table public.creditos_de_verba    enable row level security;
alter table public.creditos_de_verba    force  row level security;

-- clientes_no_provedor -------------------------------------------------------
-- Sem grant para o cliente: o id do Asaas não é informação que ele use, e
-- nenhuma tela precisa dele.
grant select, insert         on public.clientes_no_provedor to marketize_sistema;
grant select                 on public.clientes_no_provedor to marketize_operador;

create policy clientes_no_provedor_sistema on public.clientes_no_provedor
  for all to marketize_sistema
  using (true) with check (true);

create policy clientes_no_provedor_operador on public.clientes_no_provedor
  for select to marketize_operador
  using (true);

-- creditos_de_verba ----------------------------------------------------------
-- O cliente lê a própria verba sem taxa — a tela mostra o saldo e a validade
-- (ADR-0009 §4). Não escreve: crédito que o cliente grava é desconto que ele
-- se dá.
grant select                 on public.creditos_de_verba to marketize_cliente;
grant select                 on public.creditos_de_verba to marketize_operador;
grant select, insert, update on public.creditos_de_verba to marketize_sistema;

create policy creditos_cliente_le on public.creditos_de_verba
  for select to marketize_cliente
  using (account_id = public.current_account_id());

create policy creditos_operador_le on public.creditos_de_verba
  for select to marketize_operador
  using (true);

create policy creditos_sistema on public.creditos_de_verba
  for all to marketize_sistema
  using (true) with check (true);
