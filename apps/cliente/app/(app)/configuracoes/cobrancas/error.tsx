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
    <ErroDePagina titulo="Cobranças" erro={error} reset={reset}>
      Não consegui carregar o histórico. Nenhuma cobrança foi feita ou refeita por causa disto.
    </ErroDePagina>
  );
}
