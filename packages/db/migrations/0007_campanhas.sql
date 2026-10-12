-- 0007 — A campanha na Meta, pedida na conversa (ADR-0020)
--
--   conexoes_meta          o token do cliente, cifrado, e o que ele escolheu
--   propostas_de_campanha  o que o agente montou e espera o SIM
--   campanhas              o que subiu, com os ids da Meta para retomar sem duplicar
--   controles_da_conta     isenção de taxa e interruptor de escrita, por conta
--
-- A ordem repete a das anteriores: tabelas, e só então grants e políticas.

-- ---------------------------------------------------------------------------
-- 1. conexoes_meta
-- ---------------------------------------------------------------------------
-- Uma por negócio. O token dá acesso à conta de anúncio do cliente, e por isso
-- vai **cifrado** (AES-256-GCM, chave `CHAVE_DOS_TOKENS_META`, que só o
-- servidor tem): banco vazado não entrega acesso a conta de ninguém (RNF-04).
create table if not exists public.conexoes_meta (
  id                     uuid primary key default gen_random_uuid(),
  account_id             uuid not null unique references public.accounts (id) on delete cascade,
  token_cifrado          text not null,
  -- 'USER' (60 dias, renovável) ou 'SYSTEM_USER' (Login for Business, não vence).
  tipo_de_token          text not null,
  token_expira_em        timestamptz,
  escopos                text[] not null default '{}',
  usuario_meta_id        text,
  -- O que a pessoa escolheu. Nulo enquanto há mais de uma opção e ela não decidiu.
  conta_de_anuncio_id    text,
  conta_de_anuncio_nome  text,
  moeda                  text,
  pagina_id              text,
  pagina_nome            text,
  instagram_id           text,
  instagram_usuario      text,
  -- Latitude, longitude e cidade da Página, quando ela tem endereço.
  local                  jsonb,
  -- As contas de anúncio e as Páginas encontradas na conexão, para a escolha.
  opcoes                 jsonb not null default '{}'::jsonb,
  -- A lista numerada de posts que o agente mostrou ("1, 2 ou 3?"), na ordem.
  -- O número que a pessoa responde é traduzido por esta lista, e não por uma
  -- leitura nova: um post publicado no meio mudaria a numeração.
  posts_mostrados        jsonb not null default '[]'::jsonb,
  conectada_em           timestamptz not null default now(),
  atualizada_em          timestamptz not null default now()
);

comment on table public.conexoes_meta is
  'O acesso do cliente à Meta: token cifrado e a conta, Página e Instagram escolhidos.';

-- ---------------------------------------------------------------------------
-- 2. propostas_de_campanha
-- ---------------------------------------------------------------------------
-- **O texto livre não sobe nada** (ADR-0010): quem sobe é o SIM a uma proposta
-- que o código montou, conferiu e mostrou. A especificação guardada aqui é a
-- que vai para a Meta, byte a byte — não se remonta nada depois do SIM.
create table if not exists public.propostas_de_campanha (
  id             uuid primary key default gen_random_uuid(),
  account_id     uuid not null references public.accounts (id) on delete cascade,
  contato_id     uuid not null references public.contatos (id) on delete cascade,
  especificacao  jsonb not null,
  resumo         text not null,
  estado         text not null default 'pendente'
    check (estado in ('pendente', 'aceita', 'substituida', 'vencida')),
  expira_em      timestamptz not null,
  criada_em      timestamptz not null default now(),
  respondida_em  timestamptz
);

-- Uma pendente por negócio: o SIM sempre se refere a uma proposta só.
create unique index if not exists propostas_uma_pendente_por_conta
  on public.propostas_de_campanha (account_id) where estado = 'pendente';

comment on table public.propostas_de_campanha is
  'O que o agente montou e o cliente ainda não confirmou. Só o SIM a uma pendente sobe.';

-- ---------------------------------------------------------------------------
-- 3. campanhas
-- ---------------------------------------------------------------------------
-- A proposta é a chave de idempotência: `unique (proposta_id)`. Dois SIM
-- seguidos, ou a Meta lenta e a pessoa repetindo, disputam a mesma linha e só
-- um sobe. Cada id que a Meta devolve vai para `progresso` antes do passo
-- seguinte, e a retomada continua dali em vez de criar outra campanha.
create table if not exists public.campanhas (
  id                    uuid primary key default gen_random_uuid(),
  account_id            uuid not null references public.accounts (id) on delete cascade,
  proposta_id           uuid not null unique references public.propostas_de_campanha (id),
  estado                text not null default 'subindo'
    check (estado in ('subindo', 'no_ar', 'falhou', 'pausada')),
  progresso             jsonb not null default '{}'::jsonb,
  conta_de_anuncio_id   text not null,
  verba_total_centavos  integer not null check (verba_total_centavos > 0),
  inicio                timestamptz not null,
  termino               timestamptz not null,
  erro                  text,
  criada_em             timestamptz not null default now(),
  atualizada_em         timestamptz not null default now()
);

create index if not exists campanhas_account_id on public.campanhas (account_id);

comment on table public.campanhas is
  'O que subiu na Meta, com os ids de cada nível para retomar sem duplicar.';

-- ---------------------------------------------------------------------------
-- 4. controles_da_conta
-- ---------------------------------------------------------------------------
-- **Tabela própria, e não colunas em `accounts`**, porque o cliente tem
-- `update` em `accounts` (0001): uma coluna `isenta_de_taxa` ali seria uma
-- isenção que o próprio cliente consegue se dar. Aqui só o operador e o
-- sistema escrevem, e cada mudança vai para o `audit_log` (ADR-0020, emenda 1).
create table if not exists public.controles_da_conta (
  account_id       uuid primary key references public.accounts (id) on delete cascade,
  -- A conta de teste do beta: não paga taxa, mas continua com o teto.
  isenta_de_taxa   boolean not null default false,
  -- O interruptor de emergência por conta (ADR-0020 §7).
  escrita_pausada  boolean not null default false,
  atualizado_em    timestamptz not null default now()
);

comment on table public.controles_da_conta is
  'Isenção de taxa e interruptor de escrita. Só operador e sistema escrevem.';

-- ---------------------------------------------------------------------------
-- 5. RLS
-- ---------------------------------------------------------------------------
alter table public.conexoes_meta         enable row level security;
alter table public.conexoes_meta         force  row level security;
alter table public.propostas_de_campanha enable row level security;
alter table public.propostas_de_campanha force  row level security;
alter table public.campanhas             enable row level security;
alter table public.campanhas             force  row level security;
alter table public.controles_da_conta    enable row level security;
alter table public.controles_da_conta    force  row level security;

-- conexoes_meta --------------------------------------------------------------
-- O cliente e o operador leem **por coluna**, e o token não está na lista:
-- nem cifrado ele sai daqui por um papel que não seja o sistema.
grant select (id, account_id, tipo_de_token, token_expira_em, escopos,
              conta_de_anuncio_id, conta_de_anuncio_nome, moeda,
              pagina_id, pagina_nome, instagram_id, instagram_usuario,
              opcoes, conectada_em, atualizada_em)
  on public.conexoes_meta to marketize_cliente, marketize_operador;
grant select, insert, update, delete on public.conexoes_meta to marketize_sistema;

create policy conexoes_meta_cliente_le on public.conexoes_meta
  for select to marketize_cliente
  using (account_id = public.current_account_id());
create policy conexoes_meta_operador_le on public.conexoes_meta
  for select to marketize_operador
  using (true);
create policy conexoes_meta_sistema on public.conexoes_meta
  for all to marketize_sistema
  using (true) with check (true);

-- propostas_de_campanha -------------------------------------------------------
grant select                 on public.propostas_de_campanha to marketize_cliente;
grant select                 on public.propostas_de_campanha to marketize_operador;
grant select, insert, update on public.propostas_de_campanha to marketize_sistema;

create policy propostas_cliente_le on public.propostas_de_campanha
  for select to marketize_cliente
  using (account_id = public.current_account_id());
create policy propostas_operador_le on public.propostas_de_campanha
  for select to marketize_operador
  using (true);
create policy propostas_sistema on public.propostas_de_campanha
  for all to marketize_sistema
  using (true) with check (true);

-- campanhas ------------------------------------------------------------------
grant select                 on public.campanhas to marketize_cliente;
grant select                 on public.campanhas to marketize_operador;
grant select, insert, update on public.campanhas to marketize_sistema;

create policy campanhas_cliente_le on public.campanhas
  for select to marketize_cliente
  using (account_id = public.current_account_id());
create policy campanhas_operador_le on public.campanhas
  for select to marketize_operador
  using (true);
create policy campanhas_sistema on public.campanhas
  for all to marketize_sistema
  using (true) with check (true);

-- controles_da_conta -----------------------------------------------------------
-- Sem grant para cliente: nem ler. Saber que a própria conta é isenta não muda
-- nada para ele, e o que o cliente não lê ele também não tenta mudar.
grant select, insert, update on public.controles_da_conta to marketize_operador;
grant select, insert, update on public.controles_da_conta to marketize_sistema;

create policy controles_operador on public.controles_da_conta
  for all to marketize_operador
  using (true) with check (true);
create policy controles_sistema on public.controles_da_conta
  for all to marketize_sistema
  using (true) with check (true);
