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
    <ErroDePagina titulo="Aprender" erro={error} reset={reset}>
      Não consegui carregar as aulas. Seu progresso continua salvo.
    </ErroDePagina>
  );
}
