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
      Não consegui abrir este curso. Nada do que já estava salvo se perdeu, e o estado de publicação
      não mudou.
    </ErroDePagina>
  );
}
