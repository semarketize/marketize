-- 0002 — Identidade: o telefone, o vínculo com os negócios, o cadastro e o
-- link mágico.
--
-- O ADR-0014 move a identidade do e-mail para o telefone, porque o produto é
-- o agente no WhatsApp (ADR-0013) e lá a pessoa chega por uma mensagem, não
-- por um formulário. Três consequências de schema, nesta ordem:
--
--   1. `users` ganha telefone, e ele é único — é a chave que o webhook usa.
--   2. `users.account_id` sai. Um usuário pode ter vários negócios (ADR-0014
--      §5), e coluna única não representa isso. Entra `usuarios_contas`.
--   3. Nasce `links_magicos`, que é credencial em trânsito e por isso guarda
--      resumo, nunca o código.
--
-- A ordem aqui repete a do 0001: tabelas, e só então grants e políticas.
-- Nenhuma tabela com dado de cliente existe sem a política que a protege.

-- ---------------------------------------------------------------------------
-- 1. Telefone e cadastro em `users`
-- ---------------------------------------------------------------------------
-- E.164 sem formatação: `+5531999998888`. O webhook da Meta entrega `wa_id`
-- nesse formato sem o `+`, e normalizar na borda é mais barato que aceitar
-- duas grafias e descobrir a divergência quando dois registros do mesmo
-- número já existirem.
--
-- Nulo para operador e admin: eles entram por e-mail e senha (RF-02).

-- O e-mail deixa de ser obrigatório. Quem chega por uma mensagem **não tem**
-- e-mail até preencher o cadastro, e `null` diz isso — enquanto string vazia
-- colidiria no índice `users_email_unico` já no segundo cliente. Operador e
-- admin continuam obrigados a ter, porque entram por ele (RF-02).
alter table public.users alter column email drop not null;

alter table public.users
  add constraint operador_tem_email
  check (papel = 'cliente' or email is not null);

alter table public.users add column if not exists telefone text;
alter table public.users add column if not exists cpf_cnpj text;
alter table public.users add column if not exists cadastro_completo_em timestamptz;

-- Único entre os que têm, e índice parcial porque operador tem nulo e nulo
-- não colide no Postgres — mas o índice parcial deixa a intenção escrita.
create unique index if not exists users_telefone_unico
  on public.users (telefone)
  where telefone is not null;

alter table public.users
  add constraint telefone_em_e164
  check (telefone is null or telefone ~ '^\+[1-9][0-9]{7,14}$');

-- O cadastro só está completo quando o Asaas tem o que precisa: `name` e
-- `cpfCnpj` são os campos obrigatórios de lá. Marcar a data sem o documento
-- produziria cliente que não dá para cobrar.
alter table public.users
  add constraint cadastro_completo_tem_o_que_o_asaas_pede
  check (
    cadastro_completo_em is null
    or (cpf_cnpj is not null and nome is not null and email is not null)
  );

comment on column public.users.telefone is
  'Identidade no WhatsApp, em E.164. Verificado pela Meta — o webhook só entrega número registrado.';
comment on column public.users.cadastro_completo_em is
  'Quando o cadastro do RF-58 foi preenchido. Nulo = conversa livre, sem poder agir (RF-59).';

-- ---------------------------------------------------------------------------
-- 2. Um usuário, vários negócios
-- ---------------------------------------------------------------------------
-- A tabela que o ADR-0014 §5 exige. Ela é também o lugar onde mora o risco
-- registrado lá: existe um passo de escolha de conta, e é nele que a campanha
-- sobe na conta errada. O banco garante o alcance; quem garante que a pessoa
-- escolheu certo é o agente, nomeando o negócio antes de agir.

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

-- O par agora é com a tabela de vínculo, e a checagem não cabe num `check`
-- de coluna. Fica como contrato de aplicação, e o teste de isolamento prova.
comment on table public.usuarios_contas is
  'Quais negócios cada usuário acessa. Substitui users.account_id (ADR-0014 §5).';

-- ---------------------------------------------------------------------------
-- 3. Link mágico
-- ---------------------------------------------------------------------------
-- É credencial em trânsito (ADR-0014 §4). Por isso:
--
--   - guarda o **resumo** do código, nunca o código: banco vazado não entrega
--     link utilizável;
--   - tem finalidade, para que o link de conectar conta não sirva de chave
--     mestra do portal;
--   - tem validade curta e marca de uso, e a troca por sessão queima o código.
--
-- Nenhum papel de cliente recebe grant aqui. Quem valida é o `sistema`, que é
-- o papel do servidor antes de existir sessão.

create table if not exists public.links_magicos (
  id         uuid primary key default gen_random_uuid(),
  /** sha256 do código em hex. O código em claro nunca é persistido. */
  resumo     text not null unique,
  user_id    uuid not null references public.users (id) on delete cascade,
  /** Para qual negócio o link abre. Nulo quando o destino não depende de conta. */
  account_id uuid references public.accounts (id) on delete cascade,
  finalidade text not null,
  expira_em  timestamptz not null,
  usado_em   timestamptz,
  criado_em  timestamptz not null default now()
);

create index if not exists links_magicos_user_id on public.links_magicos (user_id);
create index if not exists links_magicos_account_id on public.links_magicos (account_id);
-- A varredura de expirados é por data, e sem índice ela vira sequencial na
-- tabela que mais cresce por cliente ativo.
create index if not exists links_magicos_expira_em on public.links_magicos (expira_em);

comment on table public.links_magicos is
  'Credencial de uso único para entrar no portal (RF-60). Guarda resumo, nunca o código.';

-- ---------------------------------------------------------------------------
-- 4. Idempotência do webhook
-- ---------------------------------------------------------------------------
-- A Cloud API reentrega mensagem quando não recebe 200 a tempo, e o
-- invariante do projeto diz que todo webhook é idempotente. A chave é o id da
-- mensagem, que a Meta garante único.

create table if not exists public.whatsapp_mensagens (
  mensagem_id text primary key,
  account_id  uuid references public.accounts (id) on delete cascade,
  recebida_em timestamptz not null default now()
);

create index if not exists whatsapp_mensagens_account_id on public.whatsapp_mensagens (account_id);

comment on table public.whatsapp_mensagens is
  'Mensagens já processadas. Existe para a reentrega da Meta não produzir ação dobrada.';

-- ---------------------------------------------------------------------------
-- 5. RLS: habilitar, forçar, e política para cada papel que precisa
-- ---------------------------------------------------------------------------

alter table public.usuarios_contas    enable row level security;
alter table public.usuarios_contas    force  row level security;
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

-- links_magicos --------------------------------------------------------------
-- Sem grant para cliente nem para operador. Um link é credencial: quem puder
-- lê-lo pode entrar como outra pessoa, e operador tem acesso transversal.
-- Nem o resumo sai daqui.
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
