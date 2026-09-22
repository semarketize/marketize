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
    <ErroDePagina titulo="Projeto" erro={error} reset={reset}>
      Não consegui abrir este projeto. O que já foi criado nele continua guardado.
    </ErroDePagina>
  );
}
