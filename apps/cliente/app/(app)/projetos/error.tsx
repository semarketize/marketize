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
    <ErroDePagina titulo="Projetos" erro={error} reset={reset}>
      Não consegui carregar sua biblioteca. Nenhum projeto foi perdido — eles continuam guardados.
    </ErroDePagina>
  );
}
