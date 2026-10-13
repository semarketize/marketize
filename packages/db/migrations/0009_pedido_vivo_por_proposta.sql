-- 0009 — Um pedido vivo por proposta, e não um pedido para sempre.
--
-- A 0008 pôs `unique` em `pedidos_de_campanha.proposta_id` para uma proposta
-- não ser cobrada duas vezes. Mas o PIX que vence devolve a proposta ao SIM
-- (ADR-0018 §6: "depois disso eu gero outro"), e o pedido cancelado continuava
-- segurando a vaga: o SIM seguinte batia no `unique` e a pessoa não conseguia
-- pagar de novo. O que não pode existir são **dois pedidos vivos** para a
-- mesma proposta — o cancelado já não cobra nada.

alter table public.pedidos_de_campanha
  drop constraint if exists pedidos_de_campanha_proposta_id_key;

create unique index if not exists pedidos_um_vivo_por_proposta
  on public.pedidos_de_campanha (proposta_id)
  where proposta_id is not null and estado <> 'cancelado';
