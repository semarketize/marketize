-- ---------------------------------------------------------------------------
-- 0013 — Saber se a mensagem chegou
--
-- A Meta devolve, por webhook, um aviso por etapa de cada mensagem que a gente
-- manda: `sent`, `delivered`, `read` e `failed` — este último com código e
-- motivo. Até 20/10/2026 a gente lia só `value.messages` (as que **entram**) e
-- descartava `value.statuses` sem abrir.
--
-- **O preço disso apareceu na primeira cliente de fora.** O link para conectar
-- a conta da Meta não chegou no telefone dela; do nosso lado o registro dizia
-- "enviado", porque a Meta tinha devolvido 200 e um id. Aceitar não é
-- entregar, e o aviso que explicava a diferença a gente nunca leu.
--
-- O aviso é ligado à **linha do histórico**, e não a uma tabela nova, porque
-- é no histórico que a pergunta nasce: "a mensagem com o PIX chegou?". Com a
-- entrega na mesma linha do texto, a conversa diz sozinha o que não chegou.
-- ---------------------------------------------------------------------------

alter table public.conversa_mensagens
  -- O id que a Meta devolveu no envio. Nulo no que a pessoa mandou (não é
  -- nosso) e no que foi gravado antes desta migration.
  add column if not exists mensagem_id text,

  add column if not exists entrega text
    check (entrega in ('enviada', 'entregue', 'lida', 'falhou')),

  -- O código da tabela de erros da Meta. É por ele que se procura o motivo —
  -- 131036 é "não entregou em nenhum aparelho", 131026 é "não entregável".
  add column if not exists entrega_erro_codigo integer,
  add column if not exists entrega_erro text,
  add column if not exists entrega_em timestamptz;

comment on column public.conversa_mensagens.mensagem_id is
  'O id da Meta, para casar o aviso de entrega com a linha. Nulo no que a pessoa mandou.';

comment on column public.conversa_mensagens.entrega is
  'O último aviso da Meta sobre esta mensagem. Nulo = nunca soubemos.';

-- Único porque o id da Meta é único por mensagem, e parcial porque a maioria
-- das linhas não tem id — as que a pessoa mandou, e as de antes de 20/10/2026.
create unique index if not exists conversa_mensagens_mensagem_id
  on public.conversa_mensagens (mensagem_id)
  where mensagem_id is not null;

-- O `sistema` tinha `select, insert`. Anotar a entrega é `update`, e sem este
-- grant o aviso chegaria e não teria onde pousar.
grant update on public.conversa_mensagens to marketize_sistema;

-- ---------------------------------------------------------------------------
-- A exceção do operador: mensagem que não chegou
--
-- Vale acordar alguém porque a mensagem perdida costuma ser a que importa — o
-- link de conectar, o código do PIX. O cliente não sabe que perdeu nada: para
-- ele, a Marketize simplesmente parou de responder.
-- ---------------------------------------------------------------------------

alter table public.excecoes drop constraint if exists excecoes_tipo_check;

alter table public.excecoes add constraint excecoes_tipo_check check (tipo in (
  -- Da conversa
  'pediu_pessoa',
  'conta_suspensa',
  'agente_sem_modelo',
  'agente_afirmou_execucao',
  'mensagem_nao_chegou',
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
