-- 0010 — A operação ganha onde agir
--
--   excecoes            a caixa de entrada do operador
--   controles_globais   o interruptor geral, que hoje é variável de ambiente
--   atendimento_humano  quem assumiu a conversa, e até quando
--
-- **Por que estas três nascem juntas.** O produto promete socorro humano em
-- quinze lugares — dez frases fixas no worker, o prompt do modelo, o modal de
-- pedir ajuda do portal e o "pedir que a equipe conecte" — e não existia canal
-- nenhum. "A equipe já foi avisada" era `console.warn` num processo que ninguém
-- lê. `excecoes` é o destino desses quinze pontos; as outras duas são o que
-- permite ao operador agir depois de ver.
--
-- A ordem repete a das anteriores: tabelas, e só então grants e políticas. A
-- semente de `controles_globais` vem **antes** da RLS de propósito — com
-- `force row level security` ligada, nem o dono da tabela escapa das
-- políticas, e um insert depois dependeria de o papel da migration ter bypass.

-- ---------------------------------------------------------------------------
-- 1. excecoes
-- ---------------------------------------------------------------------------
-- `account_id` **nullable**, e isto não é descuido: quem escreve para o agente
-- pode ser um `contatos` que ainda não virou `users` (ADR-0014), e é
-- justamente quem pede pessoa com mais frequência. Exceção que só existisse
-- para conta perderia o caso mais comum.
--
-- O cliente **não tem grant aqui** — nem para ler. Mesmo argumento de
-- `controles_da_conta` (0007): o que ele não lê, ele não tenta mudar. A
-- devolutiva chega pela conversa, que é onde o produto mora (ADR-0013); o
-- histórico de solicitações no portal é a L14 e não existe ainda.
create table if not exists public.excecoes (
  id             uuid primary key default gen_random_uuid(),
  account_id     uuid references public.accounts (id) on delete cascade,
  contato_id     uuid references public.contatos (id) on delete cascade,

  -- **A identidade para não duplicar**, montada por quem abre: um cliente que
  -- tenta subir campanha cinco vezes abre cinco exceções iguais, e a caixa de
  -- entrada vira ruído no primeiro dia. Repetir incrementa `vezes`.
  --
  -- Separada de `tipo` porque as duas respondem perguntas diferentes: `tipo`
  -- é a categoria que a tela filtra, `chave` é "é esta mesma ou outra?". Dois
  -- pedidos de ajuda sobre assuntos diferentes têm o mesmo tipo e precisam de
  -- chaves diferentes, ou o segundo texto se perde.
  chave          text not null,

  tipo           text not null check (tipo in (
    -- Da conversa
    'pediu_pessoa',
    'conta_suspensa',
    'agente_sem_modelo',
    'agente_afirmou_execucao',
    -- Do pedido de campanha
    'escrita_pausada',
    'cobranca_desligada',
    'taxa_negociada',
    'cadastro_incompleto',
    -- Da subida e do dinheiro
    'campanha_falhou',
    'teto_nao_confere',
    'taxa_a_devolver',
    'plano_falhou',
    -- Da conexão com a Meta
    'token_vencendo',
    'token_vencido',
    -- Do portal
    'pedido_de_ajuda',
    'conexao_travada',
    -- Aberta à mão pelo operador
    'anotacao'
  )),

  severidade     text not null default 'media'
    check (severidade in ('alta', 'media', 'baixa')),

  resumo         text not null check (length(trim(resumo)) > 0),
  -- Contexto para decidir sem abrir outra aba. Nunca token, senha ou código.
  detalhe        jsonb not null default '{}'::jsonb,

  estado         text not null default 'aberta'
    check (estado in ('aberta', 'resolvida', 'dispensada')),

  vezes          integer not null default 1 check (vezes > 0),
  aberta_em      timestamptz not null default now(),
  -- A última vez que a mesma situação se repetiu. Nulo é "só aconteceu uma vez".
  repetida_em    timestamptz,
  resolvida_em   timestamptz,
  resolvida_por  uuid references public.users (id),
  devolutiva     text,

  -- Exceção sem conta e sem contato não tem onde ser aberta nem para quem
  -- responder. O `check` recusa a linha órfã em vez de ela aparecer na fila
  -- sem dono.
  constraint excecao_tem_dono
    check (account_id is not null or contato_id is not null),

  -- **Devolutiva textual obrigatória ao resolver** (RF-15, "sempre com
  -- devolutiva textual obrigatória, sem exceção"). No banco e não só na tela:
  -- a tela é uma validação, o `check` é a regra.
  constraint excecao_resolvida_tem_devolutiva
    check (estado <> 'resolvida'
           or (devolutiva is not null and length(trim(devolutiva)) > 0)),

  -- Quem saiu de `aberta` tem quando e por quem. Sem isto a fila mostra
  -- "resolvida" sem conseguir dizer desde quando.
  constraint excecao_fechada_tem_quando
    check (estado = 'aberta'
           or (resolvida_em is not null and resolvida_por is not null))
);

-- **Uma aberta por chave.** É o índice que faz a idempotência, e não o código
-- de quem chama: dois webhooks simultâneos da mesma falha disputam a mesma
-- linha e só um ganha.
create unique index if not exists excecoes_uma_aberta_por_chave
  on public.excecoes (chave) where estado = 'aberta';

-- A fila é lida por idade, da mais antiga para a mais nova (ADR-0007 §6).
create index if not exists excecoes_abertas_por_idade
  on public.excecoes (aberta_em) where estado = 'aberta';

create index if not exists excecoes_account_id on public.excecoes (account_id);
create index if not exists excecoes_contato_id on public.excecoes (contato_id);

comment on table public.excecoes is
  'A caixa de entrada da operação. Destino dos pontos onde o produto promete socorro humano.';

-- ---------------------------------------------------------------------------
-- 2. controles_globais
-- ---------------------------------------------------------------------------
-- **Tabela, e não variável de ambiente.** Até aqui a pausa geral era
-- `ESCRITA_EM_ADS=desligada`, lida uma vez no boot do worker: desligar em
-- emergência significava entrar no painel da Hostinger, trocar a variável e
-- reiniciar o processo. Isso não é um controle de emergência, é um deploy — e
-- o cenário em que alguém abre o painel gestor no celular é justamente a
-- emergência (`fluxo-e-navegacao.md:615`).
--
-- Uma linha só, garantida pelo tipo: `id boolean` com `check (id)` admite
-- exatamente o valor `true`, então a chave primária não tem segundo valor
-- possível. Mais barato que um trigger e impossível de burlar por insert.
create table if not exists public.controles_globais (
  id               boolean primary key default true check (id),
  escrita_pausada  boolean not null default false,
  -- Por que foi pausado. Lido pelo próximo operador que abrir o painel.
  motivo           text,
  atualizado_em    timestamptz not null default now(),
  atualizado_por   uuid references public.users (id)
);

comment on table public.controles_globais is
  'O interruptor geral de escrita em Ads. Uma linha, garantida pelo tipo da PK.';

-- A semente, antes da RLS (ver o cabeçalho). Quem lê tolera a ausência de
-- qualquer forma, como `controlesDaContaDe` já faz — mas a linha existir
-- deixa o `update` do painel ser um `update`, e não um upsert.
insert into public.controles_globais (id) values (true) on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 3. atendimento_humano
-- ---------------------------------------------------------------------------
-- Assumir a conversa **silencia o agente** para aquele contato. Sem isso o
-- cliente recebe duas respostas sobre o mesmo problema, uma do operador e uma
-- da máquina, e a que chega depois contradiz a que ele acabou de ler.
--
-- `devolve_em` é o prazo em que o agente volta sozinho. Operador esquecer de
-- devolver é o modo de falha esperado, e ele não pode deixar um cliente sem
-- resposta para sempre: o esquecimento custa 24 horas de silêncio, não a
-- conversa inteira.
create table if not exists public.atendimento_humano (
  id            uuid primary key default gen_random_uuid(),
  contato_id    uuid not null references public.contatos (id) on delete cascade,
  -- A conta, quando o contato já é cliente. Nulo para quem ainda não cadastrou.
  account_id    uuid references public.accounts (id) on delete cascade,
  operador_id   uuid not null references public.users (id),
  motivo        text not null check (length(trim(motivo)) > 0),
  assumido_em   timestamptz not null default now(),
  devolve_em    timestamptz not null,
  devolvido_em  timestamptz,
  -- Quem devolveu: o operador, ou o prazo. Nulo enquanto está aberto.
  devolvido_por text check (devolvido_por in ('operador', 'prazo'))
);

-- Um atendimento aberto por contato. Dois operadores assumindo a mesma
-- conversa é a versão humana do problema que o silêncio do agente resolve.
create unique index if not exists atendimento_um_aberto_por_contato
  on public.atendimento_humano (contato_id) where devolvido_em is null;

create index if not exists atendimento_account_id
  on public.atendimento_humano (account_id);

comment on table public.atendimento_humano is
  'Quem assumiu a conversa de um contato, e até quando o agente fica calado.';

-- ---------------------------------------------------------------------------
-- 4. RLS
-- ---------------------------------------------------------------------------
alter table public.excecoes            enable row level security;
alter table public.excecoes            force  row level security;
alter table public.controles_globais   enable row level security;
alter table public.controles_globais   force  row level security;
alter table public.atendimento_humano  enable row level security;
alter table public.atendimento_humano  force  row level security;

-- excecoes -------------------------------------------------------------------
-- Sem grant para cliente, nem de leitura (ver o comentário da tabela).
--
-- `insert` para o operador existe para a anotação de acompanhamento; `delete`
-- não existe para ninguém além do sistema, e nem para ele por política de
-- conveniência: fila de exceção é histórico de operação, e apagar o item que
-- deu errado é exatamente o que não pode ser possível.
grant select, insert, update on public.excecoes to marketize_operador;
grant select, insert, update on public.excecoes to marketize_sistema;

create policy excecoes_operador on public.excecoes
  for all to marketize_operador
  using (true) with check (true);
create policy excecoes_sistema on public.excecoes
  for all to marketize_sistema
  using (true) with check (true);

-- controles_globais ----------------------------------------------------------
-- O operador **não tem `insert` nem `delete`**: a linha já existe e é única, e
-- a única operação que faz sentido é trocar o valor dela. O sistema só lê — o
-- worker precisa saber se está pausado, não decidir que está.
grant select, update on public.controles_globais to marketize_operador;
grant select         on public.controles_globais to marketize_sistema;

create policy controles_globais_operador on public.controles_globais
  for all to marketize_operador
  using (true) with check (true);
create policy controles_globais_sistema on public.controles_globais
  for select to marketize_sistema
  using (true);

-- atendimento_humano ---------------------------------------------------------
-- O sistema escreve porque é ele quem devolve pelo prazo, e lê porque é ele
-- quem decide calar o agente antes de chamar o modelo.
grant select, insert, update on public.atendimento_humano to marketize_operador;
grant select, insert, update on public.atendimento_humano to marketize_sistema;

create policy atendimento_operador on public.atendimento_humano
  for all to marketize_operador
  using (true) with check (true);
create policy atendimento_sistema on public.atendimento_humano
  for all to marketize_sistema
  using (true) with check (true);
