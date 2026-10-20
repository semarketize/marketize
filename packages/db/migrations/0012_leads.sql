-- 0012 — Os leads da captação, e o papel que só sabe criá-los
--
--   leads             quem deixou o contato numa página de captação
--   etiquetas         as listas que o operador cria para organizar
--   leads_etiquetas   a ligação entre as duas
--
-- **Um lead não é nenhuma das três coisas que já existem.** Não é `users`,
-- porque um `users` existir já significa cadastro completo e meio cadastro é
-- exatamente o que o ADR-0014 evita. Não é `contatos`, porque aquilo quer
-- dizer "este número falou com o agente", e quem preencheu um formulário na
-- feira não falou com ninguém — inseri-lo ali faria a régua de reativação e o
-- contexto do próprio agente tratarem um estranho como alguém que mandou
-- mensagem. E não é conta, porque não há negócio nenhum sob gestão.
--
-- **O funil sai de uma junção, não de uma coluna de estado.** O painel lê
-- `leads` com `left join contatos on contatos.telefone = leads.telefone` e,
-- por ele, `users`. Isso dá três estados — só lead, já falou com o agente,
-- virou cliente — sem nenhum código de sincronia, nenhum gatilho e nenhuma
-- coluna que possa ficar velha. O preço é guardar o telefone nas duas pontas
-- no mesmo formato, e é por isso que o `check` de E.164 abaixo existe.
--
-- Nenhuma das três tem `account_id`: um lead não tem conta. O
-- `pnpm db:check-rls` varre **toda** tabela em `public`, então elas levam RLS
-- forçada e política assim mesmo — e isso está certo, porque dado pessoal de
-- quem nunca foi cliente é tão dado pessoal quanto o de quem é.

-- ---------------------------------------------------------------------------
-- 1. Os papéis da captação
-- ---------------------------------------------------------------------------
-- **A página da feira roda com uma credencial que não é a dos apps.**
--
-- Os três apps conectam como `marketize_app`, que tem os três papéis
-- concedidos e troca entre eles com `set role`. Se a página pública usasse
-- essa credencial, quem comprometesse aquele servidor viraria operador e leria
-- a carteira inteira. `marketize_sistema` também seria demais: ele lê
-- `contatos`, resolve identidade e apaga conversa.
--
-- Então são dois papéis novos, no mesmo padrão de dois níveis do 0001:
-- `marketize_captura` carrega o privilégio, e `marketize_captura_app` é a
-- credencial de conexão, membro **apenas** dele. O `noinherit` mantém a falha
-- fechada: sem `set role` explícito, nada funciona.
--
-- E o privilégio dele é **uma função**, não uma tabela. Ver a seção 5.
do $$
begin
  if not exists (select from pg_roles where rolname = 'marketize_captura') then
    create role marketize_captura nologin;
  end if;
  if not exists (select from pg_roles where rolname = 'marketize_captura_app') then
    create role marketize_captura_app nologin noinherit;
  end if;
end
$$;

grant marketize_captura to marketize_captura_app;
grant usage on schema public to marketize_captura;

-- ---------------------------------------------------------------------------
-- 2. leads
-- ---------------------------------------------------------------------------
-- `telefone` é a chave natural, e é única: na feira a pessoa preenche duas
-- vezes porque esqueceu que já tinha preenchido. A segunda vez atualiza as
-- respostas, preserva `criado_em` e o consentimento original, e soma em
-- `enviado_vezes`.
--
-- O `check` de E.164 é o que sustenta a junção com `contatos`: as duas pontas
-- guardando o mesmo número em grafias diferentes seriam dois registros
-- fingindo ser um, e o funil nunca casaria.
--
-- `segmento` fica livre de propósito, sem `check`. A lista fechada mora em
-- `@marketize/core/lead`, onde uma campanha nova pode oferecer opções
-- diferentes sem pedir migration — e o que chega aqui já passou por ela.
create table if not exists public.leads (
  id                     uuid primary key default gen_random_uuid(),
  telefone               text not null unique,
  nome                   text not null,
  negocio                text not null,
  instagram              text,
  segmento               text not null,
  origem                 text not null,
  -- Marcado pelo freio da página quando o ritmo passa do esperado. Entra
  -- assim mesmo: recusar o lead de um sábado bom é perder o que a página
  -- existe para capturar. Serve para separar enxurrada depois, não para
  -- barrar na hora.
  suspeito               boolean not null default false,
  consentimento_versao   text not null,
  consentimento_em       timestamptz not null,
  -- A nota do operador. É o único campo que ele escreve.
  observacao             text,
  enviado_vezes          integer not null default 1,
  criado_em              timestamptz not null default now(),
  atualizado_em          timestamptz not null default now(),

  constraint leads_telefone_e164 check (telefone ~ '^\+[0-9]{10,15}$'),
  constraint leads_enviado_vezes_positivo check (enviado_vezes >= 1)
);

create index if not exists leads_origem      on public.leads (origem);
create index if not exists leads_criado_em   on public.leads (criado_em desc);

comment on table public.leads is
  'Quem deixou contato numa página de captação e ainda não é contato nem cliente.';

-- ---------------------------------------------------------------------------
-- 3. etiquetas
-- ---------------------------------------------------------------------------
-- As listas, e elas são tabela e não um `text[]` na linha do lead. Renomear
-- uma etiqueta é uma linha; num array seria um `update` sobre tudo, e
-- `finc-2026` digitado errado viveria para sempre como um valor à parte.
--
-- `cor` sai do conjunto fechado do `Selo` (ADR-0005), e não é hex livre: a
-- etiqueta é desenhada pelo design system, e cor escolhida à mão é a porta por
-- onde entra o primeiro contraste não calculado.
create table if not exists public.etiquetas (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null unique,
  cor         text not null default 'neutro',
  criado_em   timestamptz not null default now(),
  -- Nulo quer dizer "foi o sistema", que é o caso da etiqueta da origem.
  criado_por  uuid references public.users(id) on delete set null,

  constraint etiquetas_cor_conhecida
    check (cor in ('neutro', 'pendente', 'aprovado', 'rejeitado', 'automatico')),
  constraint etiquetas_nome_nao_vazio check (length(trim(nome)) > 0)
);

comment on table public.etiquetas is
  'As listas que o operador cria para organizar os leads.';

create table if not exists public.leads_etiquetas (
  lead_id       uuid not null references public.leads(id)     on delete cascade,
  etiqueta_id   uuid not null references public.etiquetas(id) on delete cascade,
  aplicada_em   timestamptz not null default now(),
  aplicada_por  uuid references public.users(id) on delete set null,

  primary key (lead_id, etiqueta_id)
);

create index if not exists leads_etiquetas_por_etiqueta
  on public.leads_etiquetas (etiqueta_id);

-- ---------------------------------------------------------------------------
-- 4. RLS
-- ---------------------------------------------------------------------------
alter table public.leads            enable row level security;
alter table public.leads            force  row level security;
alter table public.etiquetas        enable row level security;
alter table public.etiquetas        force  row level security;
alter table public.leads_etiquetas  enable row level security;
alter table public.leads_etiquetas  force  row level security;

-- **O cliente não recebe grant nenhum nas três.** Não é esquecimento: o portal
-- não tem por que alcançar a lista de leads, e não alcançar por falta de
-- privilégio é melhor que não alcançar porque ninguém escreveu a consulta.
--
-- O sistema também não: o worker não sabe o que é um lead.
--
-- `delete` em `leads` não existe para ninguém. Exclusão a pedido do titular
-- passa por função que audita, como o 0011 fez com a conversa — apagar a linha
-- por consulta avulsa é o que não pode ser possível.
grant select, update on public.leads to marketize_operador;

create policy leads_operador on public.leads
  for all to marketize_operador
  using (true) with check (true);

grant select, insert, update on public.etiquetas to marketize_operador;

create policy etiquetas_operador on public.etiquetas
  for all to marketize_operador
  using (true) with check (true);

-- Aqui o operador **tem** `delete`: tirar um lead de uma lista é a operação
-- normal de organizar, e não apaga nada de ninguém.
grant select, insert, delete on public.leads_etiquetas to marketize_operador;

create policy leads_etiquetas_operador on public.leads_etiquetas
  for all to marketize_operador
  using (true) with check (true);

-- ---------------------------------------------------------------------------
-- 5. A única coisa que a página da feira sabe fazer
-- ---------------------------------------------------------------------------
-- **`marketize_captura` não tem privilégio em tabela nenhuma.** Tem `execute`
-- nesta função, e nada mais.
--
-- A diferença importa. Com `insert` e `update` na tabela, um servidor de
-- captação comprometido poderia apagar o conteúdo de todos os leads com um
-- `update` sem `where`, e um `returning` exigiria `select` — que entregaria
-- nome e telefone de todo mundo que já se cadastrou. Com a função, a superfície
-- inteira daquele servidor é: mandar um lead para dentro, e não receber nada
-- de volta.
--
-- `security definer` para a função rodar com o privilégio do dono da tabela, e
-- `search_path = ''` porque função `security definer` com `search_path` aberto
-- é o vetor clássico de escalonamento — o mesmo cuidado do 0001.
--
-- Ela também **aplica a etiqueta da origem** e **grava a auditoria**, as duas
-- por dentro: é o que permite `marketize_captura` não ter grant em
-- `etiquetas`, em `leads_etiquetas` nem em `audit_log`.
create or replace function public.registrar_lead(
  p_telefone              text,
  p_nome                  text,
  p_negocio               text,
  p_instagram             text,
  p_segmento              text,
  p_origem                text,
  p_consentimento_versao  text,
  p_consentimento_em      timestamptz,
  p_suspeito              boolean
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead_id      uuid;
  v_etiqueta_id  uuid;
  v_novo         boolean;
begin
  insert into public.leads as l (
    telefone, nome, negocio, instagram, segmento, origem,
    suspeito, consentimento_versao, consentimento_em
  )
  values (
    p_telefone, p_nome, p_negocio, p_instagram, p_segmento, p_origem,
    p_suspeito, p_consentimento_versao, p_consentimento_em
  )
  on conflict (telefone) do update set
    -- As respostas novas valem: quem preencheu de novo provavelmente está
    -- corrigindo. O consentimento e o `criado_em` **não** se mexem — o
    -- primeiro é o registro de quando e com que texto a pessoa concordou.
    nome          = excluded.nome,
    negocio       = excluded.negocio,
    instagram     = excluded.instagram,
    segmento      = excluded.segmento,
    origem        = excluded.origem,
    suspeito      = l.suspeito or excluded.suspeito,
    enviado_vezes = l.enviado_vezes + 1,
    atualizado_em = now()
  returning l.id, (l.enviado_vezes = 1) into v_lead_id, v_novo;

  -- A etiqueta da campanha nasce com o primeiro lead dela, e a partir daí é
  -- reusada. `on conflict do nothing` mais o `select` cobre as duas vezes.
  insert into public.etiquetas (nome)
  values (p_origem)
  on conflict (nome) do nothing;

  select e.id into v_etiqueta_id from public.etiquetas e where e.nome = p_origem;

  insert into public.leads_etiquetas (lead_id, etiqueta_id)
  values (v_lead_id, v_etiqueta_id)
  on conflict do nothing;

  -- A procedência. `actor_id` nulo porque não houve pessoa da casa: quem agiu
  -- foi a própria página, e `origem` diz qual.
  insert into public.audit_log (account_id, actor_id, actor_papel, action, target, metadata)
  values (
    null, null, null,
    'lead.capturado',
    'lead:' || v_lead_id::text,
    jsonb_build_object('origem', p_origem, 'repetido', not v_novo, 'suspeito', p_suspeito)
  );
end
$$;

revoke all on function public.registrar_lead(
  text, text, text, text, text, text, text, timestamptz, boolean
) from public;

grant execute on function public.registrar_lead(
  text, text, text, text, text, text, text, timestamptz, boolean
) to marketize_captura;
