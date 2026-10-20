import { CabecalhoDePagina, Esqueleto } from '@marketize/ui';

/** O esqueleto reserva a altura da tabela: a lista não deve saltar ao chegar. */
export default function Carregando() {
  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina titulo="Leads" descricao="Buscando quem se cadastrou…" />
      <div className="grade-de-cartoes">
        {[0, 1, 2, 3].map((i) => (
          <Esqueleto key={i} className="h-24" />
        ))}
      </div>
      <Esqueleto className="h-80" />
    </div>
  );
}
