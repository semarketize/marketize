'use client';

import { ErroDePagina } from '@/app/_pagina/ErroDePagina';

export default function Erro({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErroDePagina titulo="Solicitação" erro={error} reset={reset}>
      Não consegui abrir este pedido. Ele não foi perdido — continua na fila da equipe, e a resposta
      chega do mesmo jeito.
    </ErroDePagina>
  );
}
