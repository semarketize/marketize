-- 0001 — Fundação: contas, usuários, auditoria e o isolamento que os separa.
--
-- Ordem deste arquivo é deliberada: papéis, funções de contexto, tabelas,
-- e só então grants e políticas. Nenhuma tabela com dado de cliente existe
-- neste arquivo sem a política que a protege — se as duas coisas pudessem
-- ser separadas em commits diferentes, o isolamento erodiria na primeira
-- semana de pressa.

-- ---------------------------------------------------------------------------
-- 1. Papéis
-- ---------------------------------------------------------------------------
-- Três papéis de requisição, nenhum com BYPASSRLS. O papel administrativo
-- enxerga todas as contas por política explícita, nunca por bypass
-- (SPEC.md §5.1).
--
-- O usuário de conexão da aplicação é membro dos três e não tem grant
-- nenhum por conta própria. Consequência procurada: esquecer o
-- `set local role` resulta em "permission denied", não em acesso total.
-- A falha é fechada.

do $$
begin
  if not exists (select from pg_roles where rolname = 'marketize_cliente') then
    create role marketize_cliente nologin;
  end if;
  if not exists (select from pg_roles where rolname = 'marketize_operador') then
    create role marketize_operador nologin;
  end if;
  if not exists (select from pg_roles where rolname = 'marketize_sistema') then
    create role marketize_sistema nologin;
  end if;

  -- O papel de conexão da aplicação. `noinherit` é o que torna a falha
  -- fechada: sem ele, marketize_app herdaria os privilégios dos três papéis
  -- automaticamente e uma query que esquecesse o `set local role` enxergaria
  -- todas as contas. Com `noinherit`, ela recebe "permission denied".
  if not exists (select from pg_roles where rolname = 'marketize_app') then
    create role marketize_app nologin noinherit;
  end if;
end
$$;

grant marketize_cliente, marketize_operador, marketize_sistema to marketize_app;

-- ---------------------------------------------------------------------------
-- 2. Contexto da requisição
-- ---------------------------------------------------------------------------
-- As políticas leem o contexto daqui, nunca de coluna passada pela aplicação.
-- `request.jwt.claims` é populado por `set local` dentro da transação, a
-- partir do JWT já verificado pelo port de auth.
--
-- `search_path = ''` em todas: função usada em política com search_path
-- aberto é vetor de escalonamento clássico.

create or replace function public.claims_da_requisicao()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb,
    '{}'::jsonb
  )
$$;

create or replace function public.current_account_id()
returns uuid
language sql
stable
set search_path = ''
as $$
  select nullif(public.claims_da_requisicao() ->> 'account_id', '')::uuid
$$;

create or replace function public.current_user_id()
returns uuid
language sql
stable
set search_path = ''
as $$
  select nullif(public.claims_da_requisicao() ->> 'user_id', '')::uuid
$$;

-- ---------------------------------------------------------------------------
-- 3. Tabelas
-- ---------------------------------------------------------------------------

create table if not exists public.accounts (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null check (length(btrim(nome)) between 1 and 200),
  bloqueada_em  timestamptz,
  criada_em     timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);

comment on table public.accounts is
  'A conta é o negócio do cliente. Seu id é o account_id de todas as demais tabelas.';

do $$
begin
  if not exists (select from pg_type where typname = 'papel_usuario') then
    create type public.papel_usuario as enum ('cliente', 'operador', 'admin');
  end if;
end
$$;

create table if not exists public.users (
  id           uuid primary key,
  account_id   uuid references public.accounts (id) on delete cascade,
  papel        public.papel_usuario not null,
  email        text not null,
  nome         text,
  bloqueado_em timestamptz,
  criado_em    timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),

  -- Cliente pertence a uma conta; operador e admin não pertencem a nenhuma.
  -- Sem esta restrição, um operador com account_id preenchido passaria pelas
  -- políticas de cliente.
  constraint usuario_cliente_tem_conta
    check ((papel = 'cliente') = (account_id is not null))
);

comment on column public.users.id is
  'Mesmo id do usuário no provedor de auth. O port em @marketize/auth é quem os mantém em par.';

create unique index if not exists users_email_unico on public.users (lower(email));
create index if not exists users_account_id_idx on public.users (account_id);

create table if not exists public.audit_log (
  id         uuid primary key default gen_random_uuid(),
  -- Nulo quando o evento não pertence a uma conta (ex.: login de operador).
  --
  -- Sem chave estrangeira, deliberadamente. Duas razões, e as duas vieram de
  -- teste que falhou:
  --
  --   1. Operador consultando um id de conta que não existe é exatamente o
  --      padrão de enumeração que a auditoria precisa registrar. Com FK, o
  --      registro seria recusado e a tentativa sumiria.
  --   2. `on delete set null` reescreveria o histórico quando uma conta
  --      fosse excluída — inclusive na exclusão por direito do titular
  --      (LGPD), que é quando a trilha mais importa.
  --
  -- Auditoria é registro do que aconteceu, não filho relacional de quem
  -- ainda existe.
  account_id uuid,
  actor_id   uuid,
  actor_papel public.papel_usuario,
  action     text not null,
  target     text not null,
  metadata   jsonb not null default '{}'::jsonb,
  ocorrido_em timestamptz not null default now()
);

comment on table public.audit_log is
  'Append-only. Sem política de update ou delete, e sem grant — por desenho.';

create index if not exists audit_log_account_ocorrido_idx
  on public.audit_log (account_id, ocorrido_em desc);
create index if not exists audit_log_actor_ocorrido_idx
  on public.audit_log (actor_id, ocorrido_em desc);

-- ---------------------------------------------------------------------------
-- 4. RLS
-- ---------------------------------------------------------------------------
-- `force row level security` para que nem o dono da tabela escape das
-- políticas. Sem isso, qualquer conexão que caia no owner vê tudo.

alter table public.accounts  enable row level security;
alter table public.accounts  force  row level security;
alter table public.users     enable row level security;
alter table public.users     force  row level security;
alter table public.audit_log enable row level security;
alter table public.audit_log force  row level security;

grant usage on schema public to marketize_cliente, marketize_operador, marketize_sistema;

-- accounts -------------------------------------------------------------------
grant select, update on public.accounts to marketize_cliente;
grant select          on public.accounts to marketize_operador;
grant select, insert, update on public.accounts to marketize_sistema;

drop policy if exists accounts_cliente_le_a_propria on public.accounts;
create policy accounts_cliente_le_a_propria on public.accounts
  for select to marketize_cliente
  using (id = public.current_account_id());

drop policy if exists accounts_cliente_edita_a_propria on public.accounts;
create policy accounts_cliente_edita_a_propria on public.accounts
  for update to marketize_cliente
  using (id = public.current_account_id())
  with check (id = public.current_account_id());

-- Acesso transversal do operador é por política nomeada, não por bypass.
-- Toda leitura daqui obriga registro em audit_log (SPEC.md §5.4), o que é
-- contrato de aplicação: o banco garante o alcance, não a auditoria.
drop policy if exists accounts_operador_le_todas on public.accounts;
create policy accounts_operador_le_todas on public.accounts
  for select to marketize_operador
  using (true);

drop policy if exists accounts_sistema on public.accounts;
create policy accounts_sistema on public.accounts
  for all to marketize_sistema
  using (true) with check (true);

-- users ----------------------------------------------------------------------
grant select                 on public.users to marketize_cliente;
grant select                 on public.users to marketize_operador;
grant select, insert, update on public.users to marketize_sistema;

-- Cliente enxerga apenas quem pertence à própria conta. Operador e admin têm
-- account_id nulo, então esta política os exclui sem precisar citá-los.
drop policy if exists users_cliente_le_a_propria_conta on public.users;
create policy users_cliente_le_a_propria_conta on public.users
  for select to marketize_cliente
  using (account_id = public.current_account_id());

drop policy if exists users_operador_le_todos on public.users;
create policy users_operador_le_todos on public.users
  for select to marketize_operador
  using (true);

drop policy if exists users_sistema on public.users;
create policy users_sistema on public.users
  for all to marketize_sistema
  using (true) with check (true);

-- audit_log ------------------------------------------------------------------
-- Insert para os três: um caminho que não consegue auditar é pior que um
-- caminho barrado. Select só para operador. Update e delete para ninguém —
-- ausência de grant e ausência de política, as duas coisas.
grant insert on public.audit_log to marketize_cliente, marketize_operador, marketize_sistema;
grant select on public.audit_log to marketize_operador;

drop policy if exists audit_log_escrita on public.audit_log;
create policy audit_log_escrita on public.audit_log
  for insert to marketize_cliente, marketize_operador, marketize_sistema
  with check (true);

drop policy if exists audit_log_operador_le on public.audit_log;
create policy audit_log_operador_le on public.audit_log
  for select to marketize_operador
  using (true);

revoke update, delete on public.audit_log
  from marketize_cliente, marketize_operador, marketize_sistema;
