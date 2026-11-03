-- ---------------------------------------------------------------------------
-- 0015 — Quem da equipe falou
--
-- A fala da equipe era gravada com `papel = 'agente'` e mais nada — o papel
-- continua sendo esse, porque o histórico é lido pelo modelo e um terceiro
-- valor seria um papel que ele não sabe interpretar. Mas a aba Suporte do
-- gestor precisa mostrar a diferença: "Ana, da equipe" e "o agente" não são a
-- mesma voz, e quem lê a conversa depois precisa saber quem disse o quê.
--
-- A coluna é nula em toda fala do agente e em toda fala da equipe gravada
-- antes desta migration.
-- ---------------------------------------------------------------------------

alter table public.conversa_mensagens
  add column if not exists operador_id uuid references public.users (id) on delete set null;

comment on column public.conversa_mensagens.operador_id is
  'Quem da equipe mandou esta mensagem pelo painel. Nulo na fala do agente.';
