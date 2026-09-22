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
    <ErroDePagina titulo="Sobre o negócio" erro={error} reset={reset}>
      Não consegui abrir o questionário. O que você já respondeu continua salvo — nada se perdeu.
    </ErroDePagina>
  );
}
