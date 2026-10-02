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
    <ErroDePagina titulo="Campanha" erro={error} reset={reset}>
      Não consegui abrir esta campanha. Se ela estava no ar, continua no ar — nada foi pausado por
      causa disto.
    </ErroDePagina>
  );
}
