-- ---------------------------------------------------------------------------
-- 0014 — Números bloqueados, e o agente que não conversa com robô
--
-- **A fatura de outubro/2026 foi US$ 23,08, e 97% dela foram robôs.** Desde
-- 01/10/2026 a Meta cobra cada mensagem nossa acima de 1.000 por mês, mesmo
-- respondendo a quem escreveu primeiro. Três robôs de atendimento de empresas
-- escreveram para o número do agente, e o agente respondeu a cada mensagem:
-- o do gov.br/Sebrae por doze horas, a ~270 mensagens por hora; o da Coelba
-- por onze; o da Claro por oito minutos, com o modelo escrevendo cada resposta.
-- Robô responde a qualquer coisa, então cada resposta nossa puxava a próxima.
--
-- O teto de 40 por hora existia, mas só trocava o modelo pela frase fixa — e
-- a frase fixa também é mensagem cobrada.
--
-- **Por que uma lista nossa, e não só a da Meta.** A Block Users API da Meta
-- só bloqueia quem escreveu nas últimas 24 horas; tentada em 03/11/2026 nos
-- três números, devolveu 131047 para todos. Então o bloqueio vive aqui: o
-- número da lista é ignorado sem resposta (custo zero, que receber não custa),
-- e o worker pede o bloqueio à Meta **no instante em que ele escreve** — que é
-- justamente quando a regra das 24 horas deixa passar.
-- ---------------------------------------------------------------------------

create table if not exists public.numeros_bloqueados (
  -- E.164 com `+`, a mesma grafia de `contatos.telefone`. Chave pelo número e
  -- não pelo contato: o bloqueio é de quem pode escrever, e sobrevive a o
  -- contato ser apagado por pedido de exclusão.
  telefone            text primary key check (telefone ~ '^\+[0-9]{8,15}$'),
  motivo              text not null check (length(btrim(motivo)) > 0),
  -- Nulo quando entrou pela migration ou pelo sistema. Operador que bloqueia
  -- fica aqui e na auditoria.
  bloqueado_por       uuid references public.users (id) on delete set null,
  bloqueado_em        timestamptz not null default now(),
  -- Quando a Meta aceitou o bloqueio. A partir daí o número não consegue mais
  -- nos escrever, e `tentativas` para de subir.
  na_meta_em          timestamptz,
  -- A última recusa da Meta, com o código. Nula quando aceitou ou nunca tentou.
  meta_recusou        text,
  -- Quantas mensagens chegaram e foram ignoradas. É o que mostra, depois, que
  -- o bloqueio estava fazendo alguma coisa.
  tentativas          integer not null default 0,
  ultima_tentativa_em timestamptz
);

comment on table public.numeros_bloqueados is
  'Números que o agente ignora sem responder. O worker pede o bloqueio à Meta quando o número escreve.';

-- O silêncio temporário de quem pareceu robô. Ninguém fica bloqueado de vez
-- por suspeita: a pausa vence sozinha, e bloquear de vez é decisão de gente.
alter table public.contatos
  add column if not exists silenciado_ate timestamptz;

comment on column public.contatos.silenciado_ate is
  'Até quando o agente fica calado com este contato por suspeita de robô. Vence sozinho.';

-- **O operador tira o silêncio, e só ele.** Quando a suspeita é de uma
-- pessoa de verdade, "é gente" na fila precisa devolver a conversa na hora,
-- e não seis horas depois. O grant é da coluna: o operador continua sem
-- poder mudar telefone, nome ou vínculo de ninguém.
grant update (silenciado_ate) on public.contatos to marketize_operador;

create policy contatos_operador_libera on public.contatos
  for update to marketize_operador
  using (true) with check (true);

-- ---------------------------------------------------------------------------
-- RLS
--
-- Sem `account_id`: o número bloqueado não é de cliente nenhum. RLS ligada
-- mesmo assim, para que nenhum papel enxergue a tabela sem política.
--
-- O sistema lê e atualiza (conta tentativa, anota a resposta da Meta) e
-- **não insere nem apaga**: pôr ou tirar número da lista é decisão de gente.
-- ---------------------------------------------------------------------------
alter table public.numeros_bloqueados enable row level security;
alter table public.numeros_bloqueados force  row level security;

grant select, insert, update, delete on public.numeros_bloqueados to marketize_operador;
grant select, update                 on public.numeros_bloqueados to marketize_sistema;

create policy numeros_bloqueados_operador on public.numeros_bloqueados
  for all to marketize_operador
  using (true) with check (true);
create policy numeros_bloqueados_sistema on public.numeros_bloqueados
  for all to marketize_sistema
  using (true) with check (true);

-- ---------------------------------------------------------------------------
-- A exceção do operador: suspeito de robô
-- ---------------------------------------------------------------------------

alter table public.excecoes drop constraint if exists excecoes_tipo_check;

alter table public.excecoes add constraint excecoes_tipo_check check (tipo in (
  -- Da conversa
  'pediu_pessoa',
  'conta_suspensa',
  'agente_sem_modelo',
  'agente_afirmou_execucao',
  'mensagem_nao_chegou',
  'suspeito_de_robo',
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
));

-- ---------------------------------------------------------------------------
-- Os três de outubro
--
-- Na migration, e não num script, porque são a razão de a tabela existir e
-- porque são números públicos de atendimento de empresa — não dado pessoal.
-- Bloqueio decidido pelo Marco em 03/11/2026, depois da auditoria da fatura.
-- ---------------------------------------------------------------------------
insert into public.numeros_bloqueados (telefone, motivo) values
  ('+557140205353', 'Robô do atendimento gov.br/Sebrae (BA). Laço de 12 horas com o agente em 15–16/10/2026; quase toda a fatura de outubro.'),
  ('+557133706350', 'Robô do atendimento da Neoenergia Coelba. Laço de 11 horas com o agente em 13/10/2026.'),
  ('+5511999910621', 'Robô do atendimento da Claro. Laço com o modelo respondendo em 30/10/2026.')
on conflict (telefone) do nothing;
