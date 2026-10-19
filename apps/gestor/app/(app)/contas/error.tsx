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
    <ErroDePagina titulo="Contas" erro={error} reset={reset}>
      Não consegui carregar a carteira. Nenhuma conta foi alterada.
    </ErroDePagina>
  );
}
