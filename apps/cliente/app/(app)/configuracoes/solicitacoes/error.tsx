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
    <ErroDePagina titulo="Solicitações" erro={error} reset={reset}>
      Não consegui carregar seus pedidos. Nenhum deles foi perdido — continuam na fila da equipe.
    </ErroDePagina>
  );
}
