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
    <ErroDePagina titulo="Meu negócio" erro={error} reset={reset}>
      Não consegui carregar os dados do seu negócio. O cadastro e os criativos continuam guardados.
    </ErroDePagina>
  );
}
