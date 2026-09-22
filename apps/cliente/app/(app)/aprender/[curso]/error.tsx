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
    <ErroDePagina titulo="Curso" erro={error} reset={reset}>
      Não consegui abrir este curso. Seu progresso continua salvo.
    </ErroDePagina>
  );
}
