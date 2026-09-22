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
    <ErroDePagina titulo="Aula" erro={error} reset={reset}>
      Não consegui abrir esta aula. O que você já concluiu continua marcado.
    </ErroDePagina>
  );
}
