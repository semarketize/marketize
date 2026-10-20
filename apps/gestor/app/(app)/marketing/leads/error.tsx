'use client';

import { Alerta, Botao, CabecalhoDePagina } from '@marketize/ui';

/**
 * A lista não veio.
 *
 * Diz o que não deu e oferece tentar de novo — e **não** sugere que não há
 * leads. Confundir "a consulta falhou" com "não tem ninguém" numa tela de
 * captação é a diferença entre tentar de novo e achar que a feira não deu
 * resultado.
 */
export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina titulo="Leads" descricao="Quem deixou contato nas páginas de captação." />
      <Alerta tom="erro">
        Não deu para buscar os leads agora. Isso não quer dizer que não haja nenhum — a consulta é
        que não voltou.
      </Alerta>
      <div>
        <Botao variante="primaria" onClick={reset}>
          Tentar de novo
        </Botao>
      </div>
    </div>
  );
}
