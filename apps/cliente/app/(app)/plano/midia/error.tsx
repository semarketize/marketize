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
    <ErroDePagina titulo="Plano de mídia" erro={error} reset={reset}>
      Não consegui carregar o plano. Nenhuma verba foi comprometida e nenhuma taxa foi cobrada.
    </ErroDePagina>
  );
}
