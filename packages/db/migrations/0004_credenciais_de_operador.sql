-- 0004 — A credencial do operador.
--
-- O ADR-0014 separa as duas superfícies também na forma de entrar. No app do
-- cliente não há senha: a prova de identidade é o link que só chega no
-- WhatsApp daquele número. No gestor há, porque o operador não tem o número do
-- cliente, entra de qualquer máquina e precisa de algo que ele saiba.
--
-- **Por que tabela própria, e não uma coluna em `users`.** Um hash de senha é
-- o mesmo tipo de objeto que o `resumo` de `links_magicos`: quem o lê pode
-- entrar como outra pessoa. A 0002 já tirou a consequência disso — aquela
-- tabela não tem grant para cliente nem para operador, "nem o resumo sai
-- daqui". Como coluna aqui, a política `users_operador_le_todos` entregaria o
-- hash do admin a qualquer operador, que é acesso transversal por desenho. E
-- restringir por coluna obrigaria a lembrar de listar cada coluna nova de
-- `users` num grant, para sempre — uma dessas vezes alguém esquece.
--
-- A ordem repete as anteriores: tabela, e só então grants e políticas.

-- ---------------------------------------------------------------------------
-- 1. O que torna "só operador tem senha" uma regra do motor
-- ---------------------------------------------------------------------------
-- Cliente com senha não é dado faltando, é dado que não deveria existir. Um
-- `check` aqui não alcança, porque o papel vive na outra tabela — então o
-- papel vem junto na chave estrangeira composta. Rebaixar um operador a
-- cliente passa a ser recusado enquanto a credencial existir, em vez de
-- deixar para trás uma senha que ninguém mais procura.

do $$
begin
  if not exists (
    select from pg_constraint where conname = 'users_id_papel_unico'
  ) then
    alter table public.users add constraint users_id_papel_unico unique (id, papel);
  end if;
end
$$;

create table if not exists public.credenciais_de_operador (
  user_id       uuid primary key,
  -- Repetido de `users` só para a chave composta abaixo poder existir.
  papel         public.papel_usuario not null,

  -- `pbkdf2$iteracoes$salt$hash`, tudo em base64url menos as iterações.
  -- PBKDF2 por Web Crypto, e não bcrypt ou argon2: os dois exigem binário
  -- nativo, e o destino é Cloudflare Workers (ADR-0001). O formato guarda as
  -- iterações para que subir o custo depois não invalide as senhas de hoje.
  senha_hash    text not null,

  -- Nulo é "nunca trocou desde o provisionamento". É o que a tela lê para
  -- exigir a troca — senha que nasceu nas mãos de quem provisionou não é
  -- segredo de quem usa.
  trocada_em    timestamptz,

  -- Tentativas erradas desde o último acerto. **No banco**, pela mesma razão
  -- do ADR-0015 §3: em Workers cada instância tem a sua memória, e lá o
  -- contador deixa de contar sem ninguém perceber.
  tentativas    integer not null default 0 check (tentativas >= 0),
  bloqueada_ate timestamptz,

  criada_em     timestamptz not null default now(),
  atualizada_em timestamptz not null default now(),

  constraint credencial_nao_e_de_cliente check (papel <> 'cliente'),
  constraint credencial_e_de_usuario_existente
    foreign key (user_id, papel) references public.users (id, papel)
    on update cascade on delete cascade
);

comment on table public.credenciais_de_operador is
  'Senha de quem opera o painel. Sem grant para cliente nem para operador — é credencial, como links_magicos.';
comment on column public.credenciais_de_operador.senha_hash is
  'PBKDF2-SHA256 em `pbkdf2$iteracoes$salt$hash`. Nunca a senha, nunca reversível.';

-- ---------------------------------------------------------------------------
-- 2. RLS: habilitar, forçar, e um papel só
-- ---------------------------------------------------------------------------
-- Sem grant para cliente nem para operador, pelo mesmo motivo de
-- `links_magicos`. Quem verifica senha é o caminho de login, que roda como
-- `sistema` porque ainda não existe sessão — não há usuário autenticado no
-- instante em que a senha é conferida.
--
-- Sem `delete` para ninguém: a credencial morre com o usuário, pela cascata.
-- Apagar a linha à mão deixaria um operador existindo e sem como entrar, que
-- é um estado difícil de diagnosticar e fácil de criar por engano.

alter table public.credenciais_de_operador enable row level security;
alter table public.credenciais_de_operador force  row level security;

grant select, insert, update on public.credenciais_de_operador to marketize_sistema;

create policy credenciais_sistema on public.credenciais_de_operador
  for all to marketize_sistema
  using (true) with check (true);
