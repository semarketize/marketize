-- 0006 — O código de seis números pelo WhatsApp (ADR-0015)
--
-- Duas portas usam código:
--
--   1. **Entrar** (`/entrar`): quem já tem conta pede o código, e ele mora na
--      mesma linha de `links_magicos` que o link — usar um queima o outro
--      (ADR-0015 §1).
--   2. **Cadastrar pelo site** (`/criar-conta`): quem ainda não tem conta
--      prova que o número é dele antes de a conta nascer. Não há contato nem
--      usuário a quem amarrar, então a verificação tem tabela própria, presa
--      ao telefone.
--
-- O código sai pelo modelo aprovado `codigo_de_verificacao`: texto livre só
-- passa dentro da janela de 24 horas, e quem abre o portal quase nunca falou
-- com o agente nesse prazo.

-- ---------------------------------------------------------------------------
-- 1. links_magicos ganha o código
-- ---------------------------------------------------------------------------
-- **Desvio declarado do ADR-0015 §1:** o ADR desenhou `resumo_do_codigo` como
-- `unique`. Seis dígitos têm um milhão de valores; com mil linhas na tabela a
-- chance de dois códigos iguais passa de 40%, e o `unique` faria o segundo
-- pedido estourar. O resumo leva o `id` da linha como sal — dois códigos
-- iguais viram resumos diferentes — e a busca é sempre pelo `id`, que é o
-- cerco do §3. Unicidade não protege nada aqui.
alter table public.links_magicos
  add column if not exists resumo_do_codigo text,
  add column if not exists tentativas smallint not null default 0;

comment on column public.links_magicos.resumo_do_codigo is
  'sha256(id:código) dos seis números. Nulo fora da finalidade entrar (ADR-0015 §1).';
comment on column public.links_magicos.tentativas is
  'Tentativas de código. Cinco e a linha não aceita mais nenhuma (ADR-0015 §3).';

-- O limite de pedidos conta as linhas recentes do contato. Sem índice, cada
-- pedido varreria a tabela que mais cresce.
create index if not exists links_magicos_contato_criado
  on public.links_magicos (contato_id, criado_em);

-- ---------------------------------------------------------------------------
-- 2. verificacoes_de_telefone — o cadastro pelo site
-- ---------------------------------------------------------------------------
-- **Não cria contato.** Um número digitado no site só vira contato quando o
-- cadastro termina, com o código conferido. Antes disso, qualquer pessoa
-- encheria `contatos` com números alheios (o mesmo cuidado de `/entrar`).
create table if not exists public.verificacoes_de_telefone (
  id               uuid primary key default gen_random_uuid(),
  -- E.164, como em `contatos.telefone`.
  telefone         text not null,
  -- sha256(id:código). O código em claro nunca é persistido.
  resumo_do_codigo text not null,
  tentativas       smallint not null default 0,
  expira_em        timestamptz not null,
  -- O código foi digitado certo. A conta ainda não existe.
  conferida_em     timestamptz,
  -- Virou cadastro, ou foi substituída por um reenvio. Nos dois casos, morta.
  usada_em         timestamptz,
  criada_em        timestamptz not null default now()
);

create index if not exists verificacoes_de_telefone_telefone_criada
  on public.verificacoes_de_telefone (telefone, criada_em);
create index if not exists verificacoes_de_telefone_expira_em
  on public.verificacoes_de_telefone (expira_em);

comment on table public.verificacoes_de_telefone is
  'Código de seis números do cadastro pelo site. Prova o número antes de a conta nascer.';

alter table public.verificacoes_de_telefone enable row level security;
alter table public.verificacoes_de_telefone force  row level security;

-- Sem grant para cliente nem para operador, pelo motivo de `links_magicos`:
-- quem lê a linha tem metade do caminho para entrar como outra pessoa.
grant select, insert, update, delete on public.verificacoes_de_telefone to marketize_sistema;

create policy verificacoes_de_telefone_sistema on public.verificacoes_de_telefone
  for all to marketize_sistema
  using (true) with check (true);
