-- 0005 — O agente: a conversa, o briefing e o plano estratégico.
--
-- `docs/AI-SPEC-agente.md` §4. Até aqui o worker respondia com frases fixas e
-- não guardava o que a pessoa dizia — `whatsapp_mensagens` registra só o id,
-- para a idempotência. Um modelo que responde sem o histórico responde a cada
-- mensagem como se fosse a primeira.
--
-- A ordem repete a das anteriores: tabelas, e só então grants e políticas.
-- Nenhuma tabela com dado de cliente existe sem a política que a protege.

-- ---------------------------------------------------------------------------
-- 1. O histórico da conversa
-- ---------------------------------------------------------------------------
-- Por contato, e não por conta: a conversa existe antes do cadastro (RF-59), e
-- é o histórico de antes que deixa o agente lembrar, depois do cadastro, o que
-- a pessoa já contou sobre o negócio.

create table if not exists public.conversa_mensagens (
  id                    uuid primary key default gen_random_uuid(),
  contato_id            uuid not null references public.contatos (id) on delete cascade,
  papel                 text not null check (papel in ('pessoa', 'agente')),
  texto                 text not null,
  -- O consumo, nas falas que o modelo gerou. Nulo nas respostas fixas e nas
  -- falas da pessoa. É o "custo real medido" do ADR-0004 — estimar não basta.
  modelo                text,
  tokens_entrada        integer,
  tokens_cache_lidos    integer,
  tokens_cache_escritos integer,
  tokens_saida          integer,
  criado_em             timestamptz not null default now()
);

-- A leitura é sempre "as últimas N deste contato".
create index if not exists conversa_mensagens_contato_criado
  on public.conversa_mensagens (contato_id, criado_em desc);

comment on table public.conversa_mensagens is
  'O histórico da conversa no WhatsApp, por contato. Retenção pendente (RNF-09): proposta de 12 meses após a última mensagem.';

-- ---------------------------------------------------------------------------
-- 2. O briefing, versionado
-- ---------------------------------------------------------------------------
-- RF-08: atualizar o contexto cria versão nova sem apagar a anterior. Cada
-- linha é uma versão inteira, e não uma diferença: o plano guarda qual versão
-- o gerou, e reconstruir um briefing somando diferenças é onde um campo some.

create table if not exists public.contextos_do_negocio (
  id         uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts (id) on delete cascade,
  versao     integer not null check (versao > 0),
  -- A forma é `Briefing`, de `@marketize/core/briefing`. `jsonb` porque os
  -- campos são do domínio do agente e mudam com ele; colunas aqui seriam o
  -- questionário com schema.
  dados      jsonb not null,
  -- RF-63: as duas entradas escrevem no mesmo contexto.
  origem     text not null check (origem in ('conversa', 'portal')),
  criado_em  timestamptz not null default now(),
  unique (account_id, versao)
);

create index if not exists contextos_do_negocio_account_id
  on public.contextos_do_negocio (account_id);

comment on table public.contextos_do_negocio is
  'O briefing de cada negócio, uma linha por versão (RF-06, RF-08, RF-63).';

-- ---------------------------------------------------------------------------
-- 3. O plano estratégico
-- ---------------------------------------------------------------------------

create table if not exists public.planos_estrategicos (
  id                    uuid primary key default gen_random_uuid(),
  account_id            uuid not null references public.accounts (id) on delete cascade,
  -- A versão do briefing que gerou este plano. Com o briefing mudando depois,
  -- é o que responde "por que o plano diz isso".
  contexto_id           uuid not null references public.contextos_do_negocio (id) on delete cascade,
  estado                text not null default 'escrevendo'
    check (estado in ('escrevendo', 'pronto', 'aprovado', 'rejeitado', 'falhou')),
  resumo                text,
  secoes                jsonb,
  modelo                text,
  tokens_entrada        integer,
  tokens_cache_lidos    integer,
  tokens_cache_escritos integer,
  tokens_saida          integer,
  criado_em             timestamptz not null default now(),
  pronto_em             timestamptz,
  decidido_em           timestamptz,

  -- Plano pronto sem conteúdo é o estado que a tela não sabe mostrar.
  constraint plano_pronto_tem_conteudo
    check (estado in ('escrevendo', 'falhou') or (resumo is not null and secoes is not null))
);

create index if not exists planos_estrategicos_account_id
  on public.planos_estrategicos (account_id);

-- Um plano sendo escrito por negócio, no máximo. "Quero o plano" mandado duas
-- vezes seguidas — o caso comum de quem acha que a primeira não chegou —
-- não pode virar duas chamadas de modelo nem dois planos.
create unique index if not exists planos_estrategicos_um_escrevendo
  on public.planos_estrategicos (account_id)
  where estado = 'escrevendo';

comment on table public.planos_estrategicos is
  'O plano do Estrategista (RF-20). A aprovação do cliente (RF-21) é o que libera o Gestor de Mídia.';

-- ---------------------------------------------------------------------------
-- 4. RLS: habilitar, forçar, e política para cada papel que precisa
-- ---------------------------------------------------------------------------

alter table public.conversa_mensagens   enable row level security;
alter table public.conversa_mensagens   force  row level security;
alter table public.contextos_do_negocio enable row level security;
alter table public.contextos_do_negocio force  row level security;
alter table public.planos_estrategicos  enable row level security;
alter table public.planos_estrategicos  force  row level security;

-- conversa_mensagens ---------------------------------------------------------
-- Sem grant para cliente: o histórico é do contato, e o contato não é dado da
-- conta (o mesmo raciocínio de `contatos`, no 0002). O operador lê porque é
-- quem atende quando a conversa emperra — e todo acesso dele a dado de cliente
-- passa por `acesso-operador.ts`, que grava em `audit_log`.
grant select, insert on public.conversa_mensagens to marketize_sistema;
grant select         on public.conversa_mensagens to marketize_operador;

create policy conversa_mensagens_sistema on public.conversa_mensagens
  for all to marketize_sistema
  using (true) with check (true);

create policy conversa_mensagens_operador on public.conversa_mensagens
  for select to marketize_operador
  using (true);

-- contextos_do_negocio -------------------------------------------------------
-- O cliente lê o briefing do negócio em que está. Escrever, por ora, é só do
-- sistema: a gravação pela conversa roda no worker, e a do portal entra com a
-- tela de `/comecar` ligada (Fase 8). Sem `update` nem `delete` para ninguém:
-- versão gravada não muda — é isso que a palavra versão quer dizer.
grant select         on public.contextos_do_negocio to marketize_cliente;
grant select         on public.contextos_do_negocio to marketize_operador;
grant select, insert on public.contextos_do_negocio to marketize_sistema;

create policy contextos_cliente_le on public.contextos_do_negocio
  for select to marketize_cliente
  using (account_id = public.current_account_id());

create policy contextos_operador_le on public.contextos_do_negocio
  for select to marketize_operador
  using (true);

create policy contextos_sistema on public.contextos_do_negocio
  for all to marketize_sistema
  using (true) with check (true);

-- planos_estrategicos --------------------------------------------------------
-- O cliente lê os planos do negócio dele. **Aprovar é `update` de duas colunas,
-- e só para os dois desfechos dele** — o grant por coluna impede o cliente de
-- reescrever o texto do plano, e a política impede marcar como pronto um plano
-- que o Estrategista não terminou.
grant select                          on public.planos_estrategicos to marketize_cliente;
grant update (estado, decidido_em)    on public.planos_estrategicos to marketize_cliente;
grant select                          on public.planos_estrategicos to marketize_operador;
grant select, insert, update          on public.planos_estrategicos to marketize_sistema;

create policy planos_cliente_le on public.planos_estrategicos
  for select to marketize_cliente
  using (account_id = public.current_account_id());

create policy planos_cliente_decide on public.planos_estrategicos
  for update to marketize_cliente
  using (account_id = public.current_account_id() and estado = 'pronto')
  with check (account_id = public.current_account_id() and estado in ('aprovado', 'rejeitado'));

create policy planos_operador_le on public.planos_estrategicos
  for select to marketize_operador
  using (true);

create policy planos_sistema on public.planos_estrategicos
  for all to marketize_sistema
  using (true) with check (true);
