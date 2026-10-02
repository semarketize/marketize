-- 0002 — Identidade: o contato, o usuário, o vínculo com os negócios e o
-- link mágico.
--
-- O ADR-0013 move o produto para o WhatsApp, e lá a pessoa chega por uma
-- mensagem: no instante em que ela chega sabemos o telefone e o nome do
-- perfil, e mais nada. O ADR-0014 tira disso a consequência de schema.
--
-- **A separação é a decisão central deste arquivo.** Quem falou com o agente
-- e ainda não se cadastrou **não é um usuário** — é um contato. Sem isso,
-- `users` passaria a existir pela metade, com e-mail e documento nulos
-- esperando o cadastro, e toda consulta precisaria lembrar de filtrar os
-- incompletos. Com isso:
--
--   contatos  → telefone. Só. É o que se sabe de quem mandou "oi".
--   users     → nome, e-mail e documento, sempre. Existir já é estar cadastrado.
--
-- O cadastro é o que liga um ao outro, e ele acontece numa transação só.
--
-- A ordem aqui repete a do 0001: tabelas, e só então grants e políticas.
-- Nenhuma tabela com dado de cliente existe sem a política que a protege.

-- ---------------------------------------------------------------------------
-- 1. `users` passa a ser sempre completo
-- ---------------------------------------------------------------------------
-- O 0001 deixava `nome` nulo porque a identidade era o e-mail e o nome era
-- enfeite. Agora o nome é obrigatório: é o que o Asaas exige para criar
-- cliente, junto com o documento, e é com ele que o agente trata a pessoa.

alter table public.users alter column nome set not null;

-- O id deixa de depender de quem o cria. O 0001 o deixou sem default porque
-- supunha vir do provedor de auth; com entrada por link mágico, quem o gera
-- somos nós, e espalhar `gen_random_uuid()` por cada chamador é como um deles
-- esquece.
alter table public.users alter column id set default gen_random_uuid();

alter table public.users add column if not exists cpf_cnpj text;

-- CPF ou CNPJ sem formatação. Obrigatório para cliente porque é o que o Asaas
-- pede para criar cliente lá; operador e admin não são cobrados.
alter table public.users
  add constraint cliente_tem_documento
  check (papel <> 'cliente' or cpf_cnpj is not null);

comment on column public.users.cpf_cnpj is
  'CPF ou CNPJ, sem formatação. O Asaas exige `name` e `cpfCnpj` para criar cliente.';
comment on table public.users is
  'Gente cadastrada. Quem só conversou com o agente está em `contatos` (ADR-0014).';

-- ---------------------------------------------------------------------------
-- 2. Um usuário, vários negócios
-- ---------------------------------------------------------------------------
-- O ADR-0014 §5. É também o lugar onde mora o risco registrado lá: existe um
-- passo de escolha de conta, e é nele que a campanha sobe na conta errada. O
-- banco garante o alcance; quem garante que a pessoa escolheu certo é o
-- agente, nomeando o negócio antes de agir.

create table if not exists public.usuarios_contas (
  user_id    uuid not null references public.users (id) on delete cascade,
  account_id uuid not null references public.accounts (id) on delete cascade,
  criado_em  timestamptz not null default now(),
  primary key (user_id, account_id)
);

create index if not exists usuarios_contas_account_id on public.usuarios_contas (account_id);

-- Migra o que existe antes de tirar a coluna: nenhuma linha se perde.
insert into public.usuarios_contas (user_id, account_id)
select id, account_id from public.users where account_id is not null
on conflict do nothing;

-- A política de `users` do 0001 lia `account_id` da própria linha. Com o
-- vínculo em tabela à parte, ela passa a perguntar se o usuário compartilha a
-- conta atual — e precisa cair antes de a coluna sair.
drop policy if exists users_cliente_le_a_propria_conta on public.users;

alter table public.users drop constraint if exists usuario_cliente_tem_conta;
alter table public.users drop column if exists account_id;

comment on table public.usuarios_contas is
  'Quais negócios cada usuário acessa. Substitui users.account_id (ADR-0014 §5).';

-- ---------------------------------------------------------------------------
-- 3. Contatos — quem falou com o agente
-- ---------------------------------------------------------------------------
-- O telefone é a identidade no WhatsApp, e ela chega verificada pela Meta: o
-- webhook só entrega número registrado.
--
-- `user_id` nulo é o estado normal, não a exceção: a maioria de quem conversa
-- nunca se cadastra, e é justamente essa a lista que a régua de reativação
-- (RF-39) precisa alcançar — até aqui ela só enxergava quem já se cadastrou.

create table if not exists public.contatos (
  id                  uuid primary key default gen_random_uuid(),
  -- E.164 com `+`. A Meta entrega `wa_id` sem ele, e normalizar na borda é
  -- mais barato que aceitar duas grafias e descobrir, meses depois, que o
  -- mesmo número virou dois contatos.
  telefone            text not null unique,
  -- O que o WhatsApp entrega de graça em `contacts[0].profile.name`. Não é o
  -- nome do cadastro: a pessoa escolhe o que aparece no perfil dela.
  nome_do_perfil      text,
  -- Preenchido no cadastro. `unique` porque um usuário tem um telefone só —
  -- dois contatos apontando para o mesmo usuário seriam duas identidades para
  -- a mesma pessoa.
  user_id             uuid unique references public.users (id) on delete set null,
  primeiro_contato_em timestamptz not null default now(),
  ultimo_contato_em   timestamptz not null default now(),

  constraint telefone_em_e164 check (telefone ~ '^\+[1-9][0-9]{7,14}$')
);

create index if not exists contatos_ultimo_contato_em on public.contatos (ultimo_contato_em);

comment on table public.contatos is
  'Um número que falou com o agente. Vira usuário quando o cadastro é preenchido (RF-58).';

-- ---------------------------------------------------------------------------
-- 4. Link mágico
-- ---------------------------------------------------------------------------
-- É credencial em trânsito (ADR-0014 §4). Por isso:
--
--   - guarda o **resumo** do código, nunca o código: banco vazado não entrega
--     link utilizável;
--   - tem finalidade, para que o link de cadastro não sirva de chave mestra;
--   - tem validade curta e marca de uso, e a troca por sessão queima o código.
--
-- Aponta para `contatos`, e não para `users`, porque o primeiro link que
-- existe é justamente o de cadastro — mandado para quem ainda não é usuário.
-- Como todo usuário tem um contato, a referência serve aos dois casos.

create table if not exists public.links_magicos (
  id         uuid primary key default gen_random_uuid(),
  -- sha256 do código em hex. O código em claro nunca é persistido.
  resumo     text not null unique,
  contato_id uuid not null references public.contatos (id) on delete cascade,
  -- Para qual negócio o link abre. Nulo quando o destino não depende de conta.
  account_id uuid references public.accounts (id) on delete cascade,
  finalidade text not null,
  expira_em  timestamptz not null,
  usado_em   timestamptz,
  criado_em  timestamptz not null default now()
);

create index if not exists links_magicos_contato_id on public.links_magicos (contato_id);
create index if not exists links_magicos_account_id on public.links_magicos (account_id);
-- A varredura de expirados é por data, e sem índice ela vira sequencial na
-- tabela que mais cresce por cliente ativo.
create index if not exists links_magicos_expira_em on public.links_magicos (expira_em);

comment on table public.links_magicos is
  'Credencial de uso único para entrar no portal (RF-60). Guarda resumo, nunca o código.';

-- ---------------------------------------------------------------------------
-- 5. Idempotência do webhook
-- ---------------------------------------------------------------------------
-- A Cloud API reentrega mensagem quando não recebe 200 a tempo, e o
-- invariante do projeto diz que todo webhook é idempotente. A chave é o id da
-- mensagem, que a Meta garante único.

create table if not exists public.whatsapp_mensagens (
  mensagem_id text primary key,
  recebida_em timestamptz not null default now()
);

comment on table public.whatsapp_mensagens is
  'Mensagens já processadas. Existe para a reentrega da Meta não produzir ação dobrada.';

-- ---------------------------------------------------------------------------
-- 6. RLS: habilitar, forçar, e política para cada papel que precisa
-- ---------------------------------------------------------------------------

alter table public.usuarios_contas    enable row level security;
alter table public.usuarios_contas    force  row level security;
alter table public.contatos           enable row level security;
alter table public.contatos           force  row level security;
alter table public.links_magicos      enable row level security;
alter table public.links_magicos      force  row level security;
alter table public.whatsapp_mensagens enable row level security;
alter table public.whatsapp_mensagens force  row level security;

-- users ----------------------------------------------------------------------
-- A política que caiu no §2, reescrita: o cliente enxerga quem compartilha a
-- conta em que ele está agindo. Operador e admin não aparecem porque não têm
-- vínculo em `usuarios_contas`.
create policy users_cliente_le_quem_divide_a_conta on public.users
  for select to marketize_cliente
  using (
    exists (
      select 1 from public.usuarios_contas uc
      where uc.user_id = users.id
        and uc.account_id = public.current_account_id()
    )
  );

-- usuarios_contas ------------------------------------------------------------
grant select                 on public.usuarios_contas to marketize_cliente;
grant select                 on public.usuarios_contas to marketize_operador;
grant select, insert, delete on public.usuarios_contas to marketize_sistema;

-- O cliente vê o vínculo da conta em que está, não a lista dos próprios
-- negócios: saber que existe outra conta é informação da sessão, não do banco.
create policy usuarios_contas_cliente on public.usuarios_contas
  for select to marketize_cliente
  using (account_id = public.current_account_id());

create policy usuarios_contas_operador on public.usuarios_contas
  for select to marketize_operador
  using (true);

create policy usuarios_contas_sistema on public.usuarios_contas
  for all to marketize_sistema
  using (true) with check (true);

-- contatos -------------------------------------------------------------------
-- Sem grant para cliente: contato não é dado da conta dele, é dado nosso sobre
-- quem falou com o agente. O operador lê porque é quem atende quando o
-- cadastro ou a conexão emperram.
grant select, insert, update on public.contatos to marketize_sistema;
grant select                 on public.contatos to marketize_operador;

create policy contatos_sistema on public.contatos
  for all to marketize_sistema
  using (true) with check (true);

create policy contatos_operador_le on public.contatos
  for select to marketize_operador
  using (true);

-- links_magicos --------------------------------------------------------------
-- Sem grant para cliente nem para operador. Um link é credencial: quem puder
-- lê-lo pode entrar como outra pessoa, e operador tem acesso transversal.
-- Nem o resumo sai daqui.
--
-- `delete` porque a varredura de vencidos é cron, e expirado não é estado de
-- leitura: é lixo que só cresce na tabela que mais cresce por cliente ativo.
grant select, insert, update, delete on public.links_magicos to marketize_sistema;

create policy links_magicos_sistema on public.links_magicos
  for all to marketize_sistema
  using (true) with check (true);

-- whatsapp_mensagens ---------------------------------------------------------
grant select, insert on public.whatsapp_mensagens to marketize_sistema;
grant select         on public.whatsapp_mensagens to marketize_operador;

create policy whatsapp_mensagens_sistema on public.whatsapp_mensagens
  for all to marketize_sistema
  using (true) with check (true);

create policy whatsapp_mensagens_operador on public.whatsapp_mensagens
  for select to marketize_operador
  using (true);
